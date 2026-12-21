import React, { useEffect, useRef, useState, type RefObject } from 'react';
import { ServerContext } from '@/state/server';
import { SocketEvent } from '@/components/server/events';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';
import { Line } from 'react-chartjs-2';
import { useChart, useChartTickLabel } from '@/components/server/console/chart';
import { bytesToMb, bytesToString, mbToBytes, megabyteLabel } from '@/lib/formatters';
import { RiCpuLine, RiDownloadCloud2Line, RiExchangeLine, RiRam2Line, RiUploadCloud2Line } from 'react-icons/ri';
import Tooltip from '@/reviactyl/elements/tooltip/Tooltip';
import { useTranslation } from 'react-i18next';

const StatChart = ({
    icon: Icon,
    label,
    stat,
    children,
}: {
    icon: React.ElementType;
    label: string;
    stat: React.ReactNode;
    children: React.ReactNode;
}) => (
    <div className='min-w-0 overflow-hidden rounded-xl border border-gray-800 bg-gray-900/50'>
        <div className='flex items-center gap-3 p-4'>
            <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-accent'>
                <Icon className='size-5' aria-hidden='true' />
            </span>
            <div className='min-w-0'>
                <p className='text-xs text-gray-400'>{label}</p>
                <div className='truncate text-base font-semibold text-gray-50'>{stat}</div>
            </div>
        </div>
        <div className='w-full border-t border-gray-800'>
            <div className='px-2 py-3'>
                {children}
            </div>
        </div>
    </div>
);

const Limit = ({ limit }: { limit: string | null }) => (
    <span dir='ltr' className='ms-1 text-xs font-normal text-gray-400'>
        / {limit || <>&infin;</>}
    </span>
);

export default ({ history }: { history?: RefObject<string[]> }) => {
    const { t } = useTranslation('server/console');
    const status = ServerContext.useStoreState((state) => state.status.value);
    const limits = ServerContext.useStoreState((state) => state.server.data!.limits);
    const [live, setLive] = useState({ cpu: 0, memory: 0, rx: 0, tx: 0 });
    const previous = useRef<Record<'tx' | 'rx', number>>({ tx: -1, rx: -1 });

    const cpu = useChartTickLabel(t('cpu'), limits.cpu, '%', 2);
    const memory = useChartTickLabel(t('memory'), Math.floor(bytesToMb(mbToBytes(limits.memory))), megabyteLabel());
    const network = useChart(t('network'), {
        sets: 2,
        options: {
            scales: {
                y: {
                    ticks: {
                        color: `rgb(${getComputedStyle(document.documentElement)
                            .getPropertyValue('--text-muted')
                            .trim()})`,
                        callback(value) {
                            return bytesToString(typeof value === 'string' ? parseInt(value, 10) : value);
                        },
                    },
                    grid: {
                        color: `rgb(${getComputedStyle(document.documentElement)
                            .getPropertyValue('--color-700')
                            .trim()})`,
                    },
                },
            },
        },
        callback(opts, index) {
            return {
                ...opts,
                label: !index ? t('network-in') : t('network-out'),
                borderColor: !index
                    ? `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()})`
                    : '#b45309',
                backgroundColor: !index
                    ? `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim()} / 0.12)`
                    : 'rgb(180 83 9 / 0.12)',
            };
        },
    });

    useEffect(() => {
        if (status === 'offline') {
            cpu.clear();
            memory.clear();
            network.clear();
            setLive({ cpu: 0, memory: 0, rx: 0, tx: 0 });
        }
    }, [status]);

    const record = (data: string) => {
        let values: any = {};
        try {
            values = JSON.parse(data);
        } catch {
            return;
        }
        cpu.push(values.cpu_absolute);
        memory.push(Math.floor(bytesToMb(values.memory_bytes)));
        const rx = previous.current.rx < 0 ? 0 : Math.max(0, values.network.rx_bytes - previous.current.rx);
        const tx = previous.current.tx < 0 ? 0 : Math.max(0, values.network.tx_bytes - previous.current.tx);
        network.push([rx, tx]);
        setLive({ cpu: values.cpu_absolute, memory: values.memory_bytes, rx, tx });

        previous.current = { tx: values.network.tx_bytes, rx: values.network.rx_bytes };
    };

    useEffect(() => {
        history?.current?.splice(0).forEach(record);
    }, []);

    useWebsocketEvent(SocketEvent.STATS, record);

    const cpuLimit = limits.cpu ? `${limits.cpu}%` : null;
    const memoryLimit = limits.memory ? bytesToString(mbToBytes(limits.memory)) : null;

    return (
        <>
            <StatChart
                icon={RiCpuLine}
                label={t('cpu-load')}
                stat={
                    <>
                        {live.cpu.toFixed(2)}%<Limit limit={cpuLimit} />
                    </>
                }
            >
                <Line {...cpu.props} />
            </StatChart>

            <StatChart
                icon={RiRam2Line}
                label={t('memory')}
                stat={
                    <>
                        {bytesToString(live.memory)}
                        <Limit limit={memoryLimit} />
                    </>
                }
            >
                <Line {...memory.props} />
            </StatChart>

            <StatChart
                icon={RiExchangeLine}
                label={t('network')}
                stat={
                    <span dir='ltr' className='inline-flex items-center gap-3'>
                        <Tooltip arrow content={t('inbound')}>
                            <span className='inline-flex items-center gap-1 text-accent'>
                                <RiDownloadCloud2Line className='size-4' aria-hidden='true' />
                                <span className='text-gray-50'>{bytesToString(live.rx)}/s</span>
                            </span>
                        </Tooltip>
                        <Tooltip arrow content={t('outbound')}>
                            <span className='inline-flex items-center gap-1 text-amber-700 dark:text-amber-400'>
                                <RiUploadCloud2Line className='size-4' aria-hidden='true' />
                                <span className='text-gray-50'>{bytesToString(live.tx)}/s</span>
                            </span>
                        </Tooltip>
                    </span>
                }
            >
                <Line {...network.props} />
            </StatChart>
        </>
    );
};
