import React, { useEffect, useState } from 'react';
import { RiBankCardLine } from 'react-icons/ri';
import getBilling, { BillingInfo } from '@/api/server/getBilling';
import BillingDetailsModal from '@/components/server/billing/BillingDetailsModal';

export default function ServerBillingCard({ serverUuid }: { serverUuid: string }) {
    const [billing, setBilling] = useState<BillingInfo | null>(null);
    const [modalOpen, setModalOpen] = useState(false);

    useEffect(() => {
        let active = true;
        getBilling(serverUuid)
            .then((data) => { if (active && data.enabled && data.configured) setBilling(data); })
            .catch((error) => {
                if (active && error?.response?.status !== 403) console.warn('Unable to load server billing details.', error);
            });
        return () => { active = false; };
    }, [serverUuid]);

    if (!billing) return null;

    return (
        <div className='mt-2'>
            <span className='label'>Billing</span>
            <button type='button' onClick={() => setModalOpen(true)} className='flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-gray-50'>
                <RiBankCardLine className='size-5 shrink-0' />
                <span className='min-w-0 flex-1 truncate'>{billing.productName || 'Billing details'}</span>
                {billing.status && <span className='shrink-0 text-xs capitalize text-gray-500'>{billing.status}</span>}
            </button>
            <BillingDetailsModal billing={billing} visible={modalOpen} onModalDismissed={() => setModalOpen(false)} />
        </div>
    );
}
