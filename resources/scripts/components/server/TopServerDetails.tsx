import React, { useEffect, useMemo, useState } from 'react';
import { ServerContext } from '@/state/server';
import { SocketEvent, SocketRequest } from '@/components/server/events';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';
import CopyOnClick from '@/reviactyl/elements/CopyOnClick';
import { bytesToString, mbToBytes, megabyteLabel } from '@/lib/formatters';
import Can from '@/reviactyl/elements/Can';
import { Button } from '@/reviactyl/components/button';
import { useStoreState } from 'easy-peasy';
import { useTranslation } from 'react-i18next';
import {
    RiCpuLine,
    RiExternalLinkLine,
    RiHardDrive2Line,
    RiHashtag,
    RiPlayFill,
    RiRam2Line,
    RiRestartLine,
    RiStopFill,
} from 'react-icons/ri';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';
import ContentContainer from '@/reviactyl/elements/ContentContainer';

const statusStyles: Record<string, { dot: string; text: string }> = {
    running: { dot: 'bg-success', text: 'text-success' },
    offline: { dot: 'bg-danger', text: 'text-danger-text' },
    starting: { dot: 'bg-yellow-500', text: 'text-yellow-400' },
    stopping: { dot: 'bg-yellow-500', text: 'text-yellow-400' },
};

type Stats = Record<'memory' | 'cpu' | 'disk', number>;

const Limit = ({ limit, children }: { limit: string | null; children: React.ReactNode }) => (
    <span dir='ltr' className='inline-flex items-baseline gap-1'>
        {children}
        <span className='text-gray-400'>/ {limit || <>&infin;</>}</span>
    </span>
);

/** Inline stat: small icon + value, no box. */
const Stat = ({
    icon: Icon,
    label,
    className = '',
    children,
}: {
    icon: React.ElementType;
    label: string;
    className?: string;
    children: React.ReactNode;
}) => (
    <span className={`inline-flex min-w-0 items-center gap-1.5 text-xs text-gray-100 ${className}`} title={label}>
        <Icon className='size-3.5 shrink-0 text-gray-400' aria-hidden='true' />
        <span className='sr-only'>{label}</span>
        <span className='min-w-0 truncate'>{children}</span>
    </span>
);

const TopServerDetails = () => {
    const { t } = useTranslation('server/index');

    const [stats, setStats] = useState<Stats>({ memory: 0, cpu: 0, disk: 0 });

    const name = ServerContext.useStoreState((state) => state.server.data?.name);
    const status = ServerContext.useStoreState((state) => state.status.value);
    const id = ServerContext.useStoreState((state) => state.server.data!.id);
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

    useEffect(() => {
        if (!connected || !instance) return;

        instance.send(SocketRequest.SEND_STATS);
    }, [instance, connected]);

    useWebsocketEvent(SocketEvent.STATS, (data) => {
        let parsed: any = {};
        try {
            parsed = JSON.parse(data);
        } catch {
            return;
        }

        setStats({ memory: parsed.memory_bytes, cpu: parsed.cpu_absolute, disk: parsed.disk_bytes });
    });

    const style = (status && statusStyles[status]) || { dot: 'bg-gray-500', text: 'text-gray-400' };
    const statusLabel = status
        ? t(`status.${status}`, { defaultValue: status.charAt(0).toUpperCase() + status.slice(1) })
        : '…';
    const stopLabel =
        status === 'stopping'
            ? t('power.kill', { defaultValue: 'Kill' })
            : t('power.stop', { defaultValue: 'Stop' });

    const sendPower = (action: 'start' | 'stop' | 'restart' | 'kill') => {
        if (
            action === 'kill' &&
            !window.confirm(t('power.kill-confirm', { defaultValue: 'Force stop this server? Unsaved data may be lost.' }))
        ) {
            return;
        }
        instance && instance.send(SocketRequest.SET_STATE, action);
    };

    return (
        <ContentContainer className='relative z-10'>
            <div className='border-b border-gray-800 pb-3'>
                <div className='flex flex-wrap items-center gap-x-4 gap-y-2 px-4'>
                    <div className='flex min-w-0 items-center gap-2'>
                        <h1 className='truncate text-xl font-bold tracking-tight text-gray-50' title={name}>
                            {name}
                        </h1>
                        <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-800 bg-gray-900/50 px-2 py-0.5 text-xs font-medium ${style.text}`}
                        >
                            <span className={`size-2 rounded-full ${style.dot}`} aria-hidden='true' />
                            {statusLabel}
                        </span>
                        {rootAdmin && (
                            <a
                                href={`/admin/servers/${serverId}/edit`}
                                target='_blank'
                                rel='noopener noreferrer'
                                aria-label='Edit in admin'
                                className='shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-800 hover:text-gray-50'
                            >
                                <RiExternalLinkLine className='size-4' />
                            </a>
                        )}
                    </div>

                    <div className='ms-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-1'>
                        <Stat icon={RiCpuLine} label='CPU'>
                            <Limit limit={textLimits.cpu}>
                                {status === 'offline' ? '0%' : `${stats.cpu.toFixed(2)}%`}
                            </Limit>
                        </Stat>
                        <Stat icon={RiRam2Line} label={t('memory', { defaultValue: 'Memory' })}>
                            <Limit limit={textLimits.memory}>
                                {status === 'offline' ? `0 ${megabyteLabel()}` : bytesToString(stats.memory)}
                            </Limit>
                        </Stat>
                        <Stat
                            icon={RiHardDrive2Line}
                            label={t('disk', { defaultValue: 'Disk' })}
                            className='hidden xl:inline-flex'
                        >
                            <Limit limit={textLimits.disk}>{bytesToString(stats.disk)}</Limit>
                        </Stat>
                        <Stat icon={RiHashtag} label={t('server-id', { defaultValue: 'Server ID' })}>
                            <CopyOnClick text={id}>
                                <span>{id}</span>
                            </CopyOnClick>
                        </Stat>
                    </div>

                    <Can action={['control.start', 'control.stop', 'control.restart']} matchAny>
                        <div className='flex shrink-0 items-center gap-1.5'>
                            <Can action='control.start'>
                                <Button.Success
                                    type='button'
                                    className='size-8 p-0!'
                                    title={t('power.start', { defaultValue: 'Start' })}
                                    aria-label={t('power.start', { defaultValue: 'Start' })}
                                    disabled={!instance || status !== 'offline'}
                                    onClick={() => sendPower('start')}
                                >
                                    <RiPlayFill className='size-4' />
                                </Button.Success>
                            </Can>
                            <Can action='control.stop'>
                                <Button.Danger
                                    type='button'
                                    className='size-8 p-0!'
                                    title={stopLabel}
                                    aria-label={stopLabel}
                                    disabled={!instance || !status || status === 'offline'}
                                    onClick={() => sendPower(status === 'stopping' ? 'kill' : 'stop')}
                                >
                                    <RiStopFill className='size-4' />
                                </Button.Danger>
                            </Can>
                            <Can action='control.restart'>
                                <Button.Text
                                    type='button'
                                    className='size-8 p-0!'
                                    title={t('power.restart', { defaultValue: 'Restart' })}
                                    aria-label={t('power.restart', { defaultValue: 'Restart' })}
                                    disabled={!instance || !status || status === 'offline'}
                                    onClick={() => sendPower('restart')}
                                >
                                    <RiRestartLine className='size-4' />
                                </Button.Text>
                            </Can>
                        </div>
                    </Can>
                </div>
            </div>
        </ContentContainer>
    );
};

export default TopServerDetails;
