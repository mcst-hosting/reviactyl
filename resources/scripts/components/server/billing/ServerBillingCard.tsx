import { useEffect, useState } from 'react';
import getBilling, { BillingInfo } from '@/api/server/getBilling';
import BillingDetailsModal from '@/components/server/billing/BillingDetailsModal';

const getStatusColor = (status?: string | null, overdue = false) => {
    const normalized = (status || '').toLowerCase();
    if (overdue || ['cancelled', 'canceled', 'suspended', 'terminated', 'fraud'].includes(normalized)) return '#ef4444';
    if (['active', 'running', 'paid'].includes(normalized)) return '#22c55e';
    if (['pending', 'unpaid'].includes(normalized)) return '#eab308';
    return '#9ca3af';
};

const getRenewalSummary = (value?: string | null, cycle?: string | null) => {
    if (!value) return null;

    const renewal = new Date(value);
    if (Number.isNaN(renewal.getTime())) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    renewal.setHours(0, 0, 0, 0);

    const daysRemaining = Math.ceil((renewal.getTime() - today.getTime()) / 86400000);
    const normalizedCycle = (cycle || '').toLowerCase();
    const cycleLength = normalizedCycle.includes('year') || normalizedCycle.includes('annual')
        ? 365
        : normalizedCycle.includes('quarter')
          ? 90
          : normalizedCycle.includes('week')
            ? 7
            : normalizedCycle.includes('day')
              ? 1
              : 30;
    const progress = Math.min(100, Math.max(0, ((cycleLength - daysRemaining) / cycleLength) * 100));
    const renewalDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(renewal);
    const remaining = daysRemaining < 0
        ? `${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) === 1 ? '' : 's'} overdue`
        : daysRemaining === 0
          ? 'Renews today'
          : `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left`;

    return { daysRemaining, progress: daysRemaining < 0 ? 100 : progress, renewalDate, remaining };
};

export default function ServerBillingCard({ serverUuid }: { serverUuid: string }) {
    const [billing, setBilling] = useState<BillingInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setBilling(null);

        getBilling(serverUuid)
            .then((data) => {
                if (active && data.enabled && data.configured) setBilling(data);
            })
            .catch((error) => {
                if (active && error?.response?.status !== 403) console.warn('Unable to load server billing details.', error);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [serverUuid]);

    if (loading) {
        return (
            <div className='h-15 pt-1'>
                <div className='flex h-14 w-full flex-col justify-center gap-2 rounded-xl border border-gray-800 bg-gray-900 px-3 animate-pulse'>
                    <div className='flex items-center justify-between gap-2'>
                        <div className='h-3 w-36 rounded bg-gray-700' />
                        <div className='h-2.5 w-12 rounded bg-gray-700' />
                    </div>
                    <div className='h-1.5 w-full rounded-full bg-gray-700' />
                    <div className='flex items-center justify-between gap-2'>
                        <div className='h-2.5 w-20 rounded bg-gray-700' />
                        <div className='h-2.5 w-16 rounded bg-gray-700' />
                    </div>
                </div>
            </div>
        );
    }

    if (!billing) return null;

    const renewal = getRenewalSummary(billing.renewsAt, billing.billingCycle);
    const statusColor = getStatusColor(billing.status, (renewal?.daysRemaining ?? 0) < 0);

    return (
        <div className='h-15 pt-1'>
            <button
                type='button'
                onClick={() => setModalOpen(true)}
                aria-label='Open billing details'
                className='flex h-14 w-full flex-col justify-center gap-1 rounded-xl border border-gray-800 bg-gray-900 px-3 text-left transition-colors hover:border-gray-700 hover:bg-gray-800'
            >
                <span className='flex min-w-0 items-center justify-between gap-2 text-[11px] leading-3'>
                    <span className='truncate text-gray-400'>
                        Your plan: <span className='font-medium text-gray-100'>{billing.productName || 'Billing details'}</span>
                    </span>
                    {billing.status && (
                        <span className='flex shrink-0 items-center gap-1 text-[10px] font-semibold capitalize' style={{ color: statusColor }}>
                            <span className='size-1.5 rounded-full' style={{ backgroundColor: statusColor }} />
                            {billing.status}
                        </span>
                    )}
                </span>
                {renewal && (
                    <span className='h-0.75 w-full overflow-hidden rounded-full bg-gray-700'>
                        <span className='block h-full rounded-full' style={{ width: `${renewal.progress}%`, backgroundColor: statusColor }} />
                    </span>
                )}
                <span className='flex items-center justify-between gap-2 text-[10px] leading-3 text-gray-400'>
                    <span className='truncate'>{renewal ? `Renews ${renewal.renewalDate}` : billing.planName || 'Billing details'}</span>
                    {renewal && (
                        <span className='shrink-0 font-medium' style={{ color: renewal.daysRemaining < 0 ? '#ef4444' : undefined }}>
                            {renewal.remaining}
                        </span>
                    )}
                </span>
            </button>
            <BillingDetailsModal billing={billing} visible={modalOpen} onModalDismissed={() => setModalOpen(false)} />
        </div>
    );
}
