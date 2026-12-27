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

        $response = Http::withToken($key)->acceptJson()->timeout(15)->get($url.'/api/v1/admin/services/'.urlencode($serviceId), ['include' => 'user,product,plan']);
        $response->throw();
        $payload = $response->json();
        $service = $payload['data'] ?? $payload;
        if (!is_array($service)) throw new \RuntimeException('Paymenter returned an invalid response.');
        $attributes = is_array($service['attributes'] ?? null) ? $service['attributes'] : $service;
        $related = fn (string $name) => $this->included($payload, $service, $name);
        $product = $related('product');
        $plan = $related('plan');
        $user = $related('user');
        $productAttributes = $product['attributes'] ?? $product ?? [];
        $planAttributes = $plan['attributes'] ?? $plan ?? [];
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
