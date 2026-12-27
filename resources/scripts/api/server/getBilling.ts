import http from '@/api/http';

export interface BillingInfo {
    enabled: boolean;
    configured: boolean;
    platform?: 'paymenter';
    serviceId?: string;
    productName?: string;
    planName?: string | null;
    status?: string | null;
    amount?: string | null;
    billingCycle?: string | null;
    billingEmail?: string | null;
    nextDueDate?: string | null;
    renewsAt?: string | null;
    expiresAt?: string | null;
    viewUrl?: string | null;
    error?: string;
}

export default async (server: string): Promise<BillingInfo> => {
    const { data } = await http.get<BillingInfo>(`/api/client/servers/${server}/billing`);
    return data;
};
