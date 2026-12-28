<?php

namespace App\Http\Controllers\Api\Client;

use App\Models\Server;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class BillingController extends ClientApiController
{
    public function show(Request $request, Server $server): JsonResponse
    {
        if ((int) $request->user()->id !== (int) $server->owner_id) {
            return response()->json(['error' => 'You do not have permission to view billing details for this server.'], 403);
        }

        if (config('services.billing.dev')) {
            $renewsAt = now()->addDays(18)->toDateString();

            return response()->json([
                'enabled' => true,
                'configured' => true,
                'platform' => 'paymenter',
                'serviceId' => '67',
                'productName' => 'Dev Plan',
                'planName' => 'Monthly',
                'status' => 'active',
                'amount' => '19.99 USD',
                'billingCycle' => 'Every 1 month',
                'billingEmail' => $request->user()->email,
                'nextDueDate' => $renewsAt,
                'renewsAt' => $renewsAt,
                'expiresAt' => $renewsAt,
                'viewUrl' => '/?clicked=true',
            ]);
        }

        $billingUrl = trim((string) config('services.billing.url'));
        if ($billingUrl !== '' && !preg_match('/^https?:\/\//i', $billingUrl)) {
            $billingUrl = 'https://'.$billingUrl;
        }
        $billingUrl = rtrim($billingUrl, '/');
        $serviceId = trim((string) ($server->external_id ?? ''));

        if (!config('services.billing.enabled') || !$billingUrl || !$serviceId) {
            return response()->json(['enabled' => false, 'configured' => (bool) config('services.billing.enabled') && (bool) $billingUrl, 'platform' => 'paymenter']);
        }

        try {
            $key = 'billing:paymenter:'.$server->id.':'.sha1($serviceId.'|'.$billingUrl);
            $data = Cache::remember($key, now()->addMinutes(5), fn () => $this->paymenter($billingUrl, $serviceId, $server));

            return response()->json($data);
        } catch (Throwable $exception) {
            Log::warning('Failed to fetch Paymenter billing details.', ['server_id' => $server->id, 'exception' => $exception->getMessage()]);

            return response()->json(['enabled' => true, 'configured' => true, 'platform' => 'paymenter', 'serviceId' => $serviceId, 'error' => 'Billing details could not be loaded right now.'], 502);
        }
    }

    private function paymenter(string $url, string $serviceId, Server $server): array
    {
        $key = trim((string) config('services.billing.api_key'));
        if (!$key) return ['enabled' => true, 'configured' => false, 'platform' => 'paymenter', 'serviceId' => $serviceId];

        // Paymenter's ServiceResource allows user, product, invoices, and properties;
        // plan is not a service include in current Paymenter versions.
        $response = Http::withToken($key)->acceptJson()->timeout(15)->get($url.'/api/v1/admin/services/'.urlencode($serviceId), ['include' => 'user,product,invoices,properties']);
        $response->throw();
        $payload = $response->json();
        $service = $payload['data'] ?? $payload;
        if (!is_array($service)) throw new \RuntimeException('Paymenter returned an invalid response.');
        $attributes = is_array($service['attributes'] ?? null) ? $service['attributes'] : $service;
        $related = fn (string $name) => $this->included($payload, $service, $name);
        $product = $related('product');
        $user = $related('user');
        $productAttributes = $product['attributes'] ?? $product ?? [];
        $planAttributes = $this->findPaymenterPlan($url, $key, $product, $attributes);
        $userAttributes = $user['attributes'] ?? $user ?? [];
        $date = $attributes['expires_at'] ?? $attributes['next_due_date'] ?? $attributes['renews_at'] ?? null;

        $price = $attributes['price'] ?? $attributes['amount'] ?? $planAttributes['price'] ?? null;
        $currency = $attributes['currency_code'] ?? $attributes['currency'] ?? $planAttributes['currency_code'] ?? null;
        $amount = $price !== null && $price !== '' ? trim((string) $price.($currency ? ' '.$currency : '')) : null;
        $cycle = $this->paymenterCycle($planAttributes);
        $cycle ??= $planAttributes['billing_cycle'] ?? $planAttributes['period'] ?? $attributes['billing_cycle'] ?? null;

        return ['enabled' => true, 'configured' => true, 'platform' => 'paymenter', 'serviceId' => (string) ($attributes['id'] ?? $service['id'] ?? $serviceId),
            'productName' => $productAttributes['name'] ?? $attributes['product_name'] ?? 'Billing service', 'planName' => $planAttributes['name'] ?? $attributes['plan_name'] ?? null,
            'status' => $attributes['status'] ?? null, 'amount' => $amount,
            'billingCycle' => $cycle,
            'billingEmail' => $userAttributes['email'] ?? $server->user?->email, 'nextDueDate' => $date,
            'renewsAt' => $attributes['expires_at'] ?? $attributes['renews_at'] ?? $date, 'expiresAt' => $attributes['expires_at'] ?? null,
            'viewUrl' => $url.'/services/'.urlencode((string) ($service['id'] ?? $serviceId))];
    }

    private function findPaymenterPlan(string $url, string $key, ?array $product, array $service): array
    {
        $productId = $product['id'] ?? $product['attributes']['id'] ?? null;
        if (!$productId) return [];

        try {
            $response = Http::withToken($key)->acceptJson()->timeout(15)->get(
                $url.'/api/v1/admin/products/'.urlencode((string) $productId),
                ['include' => 'plans.prices']
            );
            if (!$response->successful()) return [];

            $payload = $response->json();
            if (!is_array($payload)) return [];
            $productResource = $payload['data'] ?? [];
            $planReferences = $productResource['relationships']['plans']['data'] ?? [];
            $plans = array_values(array_filter($payload['included'] ?? [], fn ($item) => in_array($item['type'] ?? null, ['plans', 'plan'], true)));
            if (!$plans) return [];

            // When the service API omits its plan id, match the service price and
            // currency against the product's plan prices; otherwise use its first plan.
            $servicePrice = isset($service['price']) ? (string) $service['price'] : null;
            $serviceCurrency = $service['currency_code'] ?? null;
            if ($servicePrice !== null) {
                foreach ($plans as $plan) {
                    $priceReferences = $plan['relationships']['prices']['data'] ?? [];
                    foreach ($payload['included'] ?? [] as $price) {
                        if (($price['type'] ?? null) !== 'prices') continue;
                        foreach ($priceReferences as $reference) {
                            if ((string) ($reference['id'] ?? '') !== (string) ($price['id'] ?? '')) continue;
                            $priceAttributes = $price['attributes'] ?? [];
                            if ((string) ($priceAttributes['price'] ?? '') === $servicePrice &&
                                (!$serviceCurrency || ($priceAttributes['currency_code'] ?? null) === $serviceCurrency)) {
                                return is_array($plan['attributes'] ?? null) ? $plan['attributes'] : [];
                            }
                        }
                    }
                }
            }

            foreach ($planReferences as $reference) {
                foreach ($plans as $plan) {
                    if ((string) ($plan['id'] ?? '') === (string) ($reference['id'] ?? '')) {
                        return is_array($plan['attributes'] ?? null) ? $plan['attributes'] : [];
                    }
                }
            }

            return is_array($plans[0]['attributes'] ?? null) ? $plans[0]['attributes'] : [];
        } catch (Throwable) {
            // Plan metadata is optional; preserve the service billing details.
            return [];
        }
    }

    private function paymenterCycle(array $plan): ?string
    {
        $period = (int) ($plan['billing_period'] ?? 0);
        $unit = strtolower(trim((string) ($plan['billing_unit'] ?? $plan['time_interval'] ?? '')));
        if ($period > 0 && $unit !== '') {
            $unit = rtrim($unit, 's');
            return 'Every '.$period.' '.$unit.($period === 1 ? '' : 's');
        }

        $name = trim((string) ($plan['name'] ?? ''));
        if ($name !== '') return $name;
        $type = strtolower(str_replace('_', '-', trim((string) ($plan['type'] ?? ''))));
        return match ($type) {
            'free' => 'Free',
            'one-time' => 'One time',
            default => null,
        };
    }

    private function included(array $payload, array $resource, string $name): ?array
    {
        $reference = $resource['relationships'][$name]['data'] ?? null;
        if (!is_array($reference)) return null;
        foreach (($payload['included'] ?? []) as $item) {
            if (($item['type'] ?? null) === ($reference['type'] ?? null) && (string) ($item['id'] ?? '') === (string) ($reference['id'] ?? '')) return $item;
        }
        return null;
    }
}
