import React, { useEffect, useState } from 'react';
import { RiBankCardLine } from 'react-icons/ri';
import getBilling, { BillingInfo } from '@/api/server/getBilling';
import BillingDetailsModal from '@/components/server/billing/BillingDetailsModal';

export default function ServerBillingCard({ serverUuid }: { serverUuid: string }) {
    const [billing, setBilling] = useState<BillingInfo | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [retry, setRetry] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        setLoading(true);
        getBilling(serverUuid)
            .then((data) => {
                if (!active) return;
                setBilling(data.enabled && (data.configured || data.error) ? data : null);
                setLoading(false);
            })
            .catch((error) => {
                if (!active) return;
                if (error?.response?.status === 403) {
                    setBilling(null);
                } else {
                    const detail = error?.response?.data?.error;
                    setBilling({
                        enabled: true,
                        configured: true,
                        serviceId: undefined,
                        error: typeof detail === 'string' && detail.length > 0
                            ? detail
                            : `Billing request failed${error?.response?.status ? ` (HTTP ${error.response.status})` : ''}. Check the panel billing configuration.`,
                    });
                }
                setLoading(false);
            });
        return () => { active = false; };
    }, [serverUuid, retry]);

    if (!billing) return null;

    return (
        <div className='mt-2'>
            <span className='label'>Billing</span>
            {billing.error ? (
                <div role='alert' className='rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2.5 text-xs text-red-300'>
                    <div className='mb-1 flex items-center gap-2 font-semibold'><RiBankCardLine className='size-4 shrink-0' />Billing unavailable</div>
                    <p className='break-words leading-relaxed'>{billing.error}</p>
                    <button type='button' onClick={() => setRetry((value) => value + 1)} disabled={loading} className='mt-2 font-medium text-red-200 underline disabled:opacity-60'>
                        {loading ? 'Retrying…' : 'Try again'}
                    </button>
                </div>
            ) : (
                <>
                    <button type='button' onClick={() => setModalOpen(true)} className='flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-gray-50'>
                        <RiBankCardLine className='size-5 shrink-0' />
                        <span className='min-w-0 flex-1 truncate'>{billing.productName || 'Billing details'}</span>
                        {billing.status && <span className='shrink-0 text-xs capitalize text-gray-500'>{billing.status}</span>}
                    </button>
                    <BillingDetailsModal billing={billing} visible={modalOpen} onModalDismissed={() => setModalOpen(false)} />
                </>
            )}
        </div>
    );
}
