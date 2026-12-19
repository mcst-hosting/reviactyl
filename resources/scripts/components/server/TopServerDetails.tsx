import React, { useEffect, useMemo, useState } from 'react';
import { ServerContext } from '@/state/server';
import { SocketEvent, SocketRequest } from '@/components/server/events';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';
import PowerButtons from '@/components/server/console/PowerButtons';
import CopyOnClick from '@/reviactyl/elements/CopyOnClick';
import Can from '@/reviactyl/elements/Can';
import { bytesToString, ip, mbToBytes, megabyteLabel } from '@/lib/formatters';
import { useStoreState } from 'easy-peasy';
import Blur from '@/reviactyl/ui/Blur';
import { useTranslation } from 'react-i18next';
import { RiCpuLine, RiExternalLinkLine, RiGlobalLine, RiHardDrive2Line, RiHashtag, RiRam2Line } from 'react-icons/ri';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';
import ContentContainer from '@/reviactyl/elements/ContentContainer';
import Card from '@/reviactyl/ui/Card';

type Stats = Record<'memory' | 'cpu' | 'disk', number>;

const Limit = ({ limit, children }: { limit: string | null; children: React.ReactNode }) => (
    <span dir='ltr' className='inline-flex items-baseline gap-1'>
        {children}
        <span className='text-xs font-normal text-gray-400'>/ {limit || <>&infin;</>}</span>
    </span>
);

interface StatProps {
    icon: React.ElementType;
    label: string;
    className?: string;
    children: React.ReactNode;
}

const Stat = ({ icon: Icon, label, className = '', children }: StatProps) => (
    <div className={`flex min-w-0 items-center gap-3 rounded-ui border border-gray-800 bg-gray-900/50 p-3 ${className}`}>
        <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-accent'>
            <Icon className='size-5' aria-hidden='true' />
        </span>
        <div className='min-w-0'>
            <p className='text-xs text-gray-400'>{label}</p>
            <div className='truncate text-sm font-semibold text-gray-50'>{children}</div>
        </div>
    </div>
);

const TopServerDetails = () => {
    const [stats, setStats] = useState<Stats>({
        memory: 0,
        cpu: 0,
        disk: 0,
    });

    const { t } = useTranslation('server/index');

    const name = ServerContext.useStoreState((state) => state.server.data?.name);
    const id = ServerContext.useStoreState((state) => state.server.data!.id);
    const status = ServerContext.useStoreState((state) => state.status.value);
    const connected = ServerContext.useStoreState((state) => state.socket.connected);
    const instance = ServerContext.useStoreState((state) => state.socket.instance);
    const limits = ServerContext.useStoreState((state) => state.server.data!.limits);
    const serverId = ServerContext.useStoreState((state) => state.server.data?.internalId);
    const accountRootAdmin = useStoreState(
        (state) => state.user.data!.rootAdmin || state.user.data!.rolePermissions.includes('servers.update'),
    );
    const { session } = useSubuserPreview();
    const rootAdmin = accountRootAdmin && !session;

    const textLimits = useMemo(
        () => ({
            cpu: limits?.cpu ? `${limits.cpu}%` : null,
            memory: limits?.memory ? bytesToString(mbToBytes(limits.memory)) : null,
            disk: limits?.disk ? bytesToString(mbToBytes(limits.disk)) : null,
        }),
        [limits],
    );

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
            memory: stats.memory_bytes,
            cpu: stats.cpu_absolute,
            disk: stats.disk_bytes,
        });
    });

    return (
        <ContentContainer className='relative z-10 space-y-3'>
            <Card className='flex flex-col gap-4 p-4! sm:p-5 md:flex-row md:items-center md:justify-between'>
                <div className='flex min-w-0 items-center gap-3'>
                    <h1 className='truncate text-2xl font-bold tracking-tight text-gray-50 sm:text-3xl' title={name}>
                        {name}
                    </h1>
                    {rootAdmin && (
                        <a
                            href={`/admin/servers/${serverId}/edit`}
                            target='_blank'
                            rel='noopener noreferrer'
                            aria-label='Edit in admin'
                            className='shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-800 hover:text-gray-50'
                        >
                            <RiExternalLinkLine className='size-5' />
                        </a>
                    )}
                </div>
                <Can action={['control.start', 'control.stop', 'control.restart']} matchAny>
                    <PowerButtons className='grid shrink-0 grid-cols-3 gap-2' />
                </Can>
            </Card>

            <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
                <Stat icon={RiGlobalLine} label={t('address', { defaultValue: 'Address' })} className='col-span-2 sm:col-span-1'>
                    <CopyOnClick text={allocation}>
                        <Blur dir='ltr' className='min-w-0'>
                            {allocation}
                        </Blur>
                    </CopyOnClick>
                </Stat>

                <Stat icon={RiCpuLine} label='CPU'>
                    <Limit limit={textLimits.cpu}>{status === 'offline' ? '0%' : `${stats.cpu.toFixed(2)}%`}</Limit>
                </Stat>

                <Stat icon={RiRam2Line} label={t('memory', { defaultValue: 'Memory' })}>
                    <Limit limit={textLimits.memory}>
                        {status === 'offline' ? `0 ${megabyteLabel()}` : bytesToString(stats.memory)}
                    </Limit>
                </Stat>

                <Stat icon={RiHardDrive2Line} label={t('disk', { defaultValue: 'Disk' })}>
                    <Limit limit={textLimits.disk}>{bytesToString(stats.disk)}</Limit>
                </Stat>

                <Stat icon={RiHashtag} label='ID'>
                    <CopyOnClick text={id}>
                        <span>{id}</span>
                    </CopyOnClick>
                </Stat>
            </div>
        </ContentContainer>
    );
};

export default TopServerDetails;
