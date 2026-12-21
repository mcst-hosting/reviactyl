import { useEffect, useState } from 'react';
import { bytesToString, ip, mbToBytes } from '@/lib/formatters';
import { ServerContext } from '@/state/server';
import { SocketEvent, SocketRequest } from '@/components/server/events';
import UptimeDuration from '@/components/server/UptimeDuration';
import StatBlock from '@/components/server/console/StatBlock';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';
import classNames from 'classnames';
import { capitalize } from '@/lib/strings';
import { useTranslation } from 'react-i18next';
import { RiGlobalLine, RiHardDrive2Line, RiHashtag, RiTimeLine } from 'react-icons/ri';
import Blur from '@/reviactyl/ui/Blur';

type Stats = Record<'disk' | 'uptime', number>;

const getBackgroundColor = (value: number, max: number | null): string | undefined => {
    const delta = !max ? 0 : value / max;

    if (delta > 0.8) {
        if (delta > 0.9) {
            return 'bg-danger';
        }
        return 'bg-amber-600';
    }

    return undefined;
};

const ServerDetailsBlock = ({ className }: { className?: string }) => {
    const { t } = useTranslation('server/console');
    const [stats, setStats] = useState<Stats>({ disk: 0, uptime: 0 });

    const status = ServerContext.useStoreState((state) => state.status.value);
    const connected = ServerContext.useStoreState((state) => state.socket.connected);
    const instance = ServerContext.useStoreState((state) => state.socket.instance);
    const supportId = ServerContext.useStoreState((state) => state.server.data!.id);
    const diskLimit = ServerContext.useStoreState((state) => state.server.data!.limits.disk);

    const allocation = ServerContext.useStoreState((state) => {
        const match = state.server.data!.allocations.find((allocation) => allocation.isDefault);

        return !match ? 'n/a' : `${match.alias || ip(match.ip)}:${match.port}`;
    });

    useEffect(() => {
        if (!connected || !instance) {
            return;
        }

        instance.send(SocketRequest.SEND_STATS);
    }, [instance, connected]);

    useWebsocketEvent(SocketEvent.STATS, (data) => {
        let stats: any = {};
        try {
            stats = JSON.parse(data);
        } catch {
            return;
        }

        setStats({
            disk: stats.disk_bytes,
            uptime: stats.uptime || 0,
        });
    });

    const diskLimitBytes = diskLimit ? mbToBytes(diskLimit) : null;

    return (
        <div className={classNames('grid grid-cols-6 gap-2 md:gap-4', className)}>
            <StatBlock icon={RiGlobalLine} title={t('address')} copyOnClick={allocation}>
                <Blur>{allocation}</Blur>
            </StatBlock>
            <StatBlock
                icon={RiTimeLine}
                title={t('uptime')}
                color={
                    connected && status
                        ? getBackgroundColor(status === 'running' ? 0 : status !== 'offline' ? 9 : 10, 10)
                        : undefined
                }
            >
                {!connected || status === null ? (
                    '—'
                ) : stats.uptime > 0 ? (
                    <UptimeDuration uptime={stats.uptime / 1000} />
                ) : (
                    capitalize(status)
                )}
            </StatBlock>
            <StatBlock
                icon={RiHardDrive2Line}
                title={diskLimitBytes ? 'Disk Usage' : 'Disk Usage (Unmetered)'}
                color={getBackgroundColor(stats.disk, diskLimitBytes)}
            >
                <span dir='ltr'>
                    {bytesToString(stats.disk)}
                    <span className='text-gray-400'> {diskLimitBytes ? <span className='text-xs'> {bytesToString(diskLimitBytes)} </span> : null}</span>
                </span>
            </StatBlock>
            <StatBlock icon={RiHashtag} title={'Support ID'} copyOnClick={supportId}>
                {supportId}
            </StatBlock>
        </div>
    );
};

export default ServerDetailsBlock;
