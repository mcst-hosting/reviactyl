import React from 'react';
import { BillingInfo } from '@/api/server/getBilling';
import asModal from '@/hoc/asModal';

const value = (text?: string | null) => text?.trim() || 'Not available';
const date = (text?: string | null) => {
    if (!text) return 'Not available';
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? text : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(parsed);
};

const BillingDetailsModal = ({ billing }: { billing: BillingInfo }) => (
    <div className='space-y-5'>
        <div className='border-b border-gray-700 pb-4'>
            <h2 className='truncate text-lg font-semibold text-gray-100'>{value(billing.productName)}</h2>
            <p className='mt-1 text-sm text-gray-400'>{value(billing.planName)} · {value(billing.status)}</p>
        </div>
        <dl className='divide-y divide-gray-800'>
            {[
                ['Amount', billing.amount], ['Billing cycle', billing.billingCycle], ['Renews', date(billing.renewsAt)],
                ['Billing email', billing.billingEmail], ['Service ID', billing.serviceId],
            ].map(([label, text]) => (
                <div key={label} className='flex justify-between gap-4 py-3 text-sm'>
                    <dt className='text-gray-400'>{label}</dt><dd className='break-all text-right font-medium text-gray-100'>{value(text)}</dd>
                </div>
            ))}
        </dl>
        {billing.viewUrl && <a href={billing.viewUrl} target='_blank' rel='noreferrer' className='inline-flex rounded-lg bg-primary-500 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-600'>View billing portal</a>}
    </div>
);

export default asModal<{ billing: BillingInfo }>({ size: 'md', accessibleName: 'Billing details' })(BillingDetailsModal);
