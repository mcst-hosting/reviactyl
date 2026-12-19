import preloadServerConsole from '@/routers/preloadServerConsole';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { prepareServer, type Server } from '@/api/server/getServer';
import useServerResources from '@/plugins/useServerResources';
import { bytesToString, ip, mbToBytes } from '@/lib/formatters';
import Spinner from '@/reviactyl/elements/Spinner';
import { RiCpuLine, RiHardDrive2Line, RiRam2Line } from 'react-icons/ri';
import { useTranslation } from 'react-i18next';
import ChangeCategoryModal from '@/components/dashboard/ChangeCategoryModal';
import Blur from '@/reviactyl/ui/Blur';

const isAlarmState = (current: number, limit: number): boolean => limit > 0 && current / mbToBytes(limit) >= 0.9;

const Usage = ({
    icon: Icon,
    alarm,
    value,
    limit,
}: {
    icon: React.ElementType;
    alarm: boolean;
    value: string;
    limit: string;
}) => (
    <div className='min-w-0 flex-1'>
        <div className={`flex items-center gap-1.5 ${alarm ? 'text-danger-text' : 'text-gray-50'}`}>
            <Icon className={`size-4 shrink-0 ${alarm ? '' : 'text-gray-400'}`} aria-hidden='true' />
            <bdi dir='ltr' className='truncate text-sm font-semibold'>
                {value}
            </bdi>
        </div>
        <p dir='ltr' className='mt-0.5 truncate text-xs text-gray-400'>
            of {limit}
        </p>
    </div>
);

const StatusPill = ({ tone, children }: { tone: 'danger' | 'warning' | 'neutral'; children: React.ReactNode }) => (
    <span
        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
            tone === 'danger'
                ? 'bg-danger/10 text-danger-text ring-danger/30'
                : tone === 'warning'
                  ? 'bg-amber-500/10 text-amber-400 ring-amber-500/30'
                  : 'bg-gray-800 text-gray-300 ring-gray-700'
        }`}
    >
        {children}
    </span>
);

export default ({
    server,
    className,
    onCategoryChanged,
    onMove,
    showCategory = true,
}: {
    server: Server;
    className?: string;
    onCategoryChanged?: () => void;
    onMove?: () => void;
    showCategory?: boolean;
}) => {
    const { t } = useTranslation('dashboard/index');
    const { ref, stats, isSuspended } = useServerResources(server);
    const [isCategoryModalVisible, setCategoryModalVisible] = useState(false);

    const alarms = { cpu: false, memory: false, disk: false };
    if (stats) {
        alarms.cpu = server.limits.cpu === 0 ? false : stats.cpuUsagePercent >= server.limits.cpu * 0.9;
        alarms.memory = isAlarmState(stats.memoryUsageInBytes, server.limits.memory);
        alarms.disk = server.limits.disk === 0 ? false : isAlarmState(stats.diskUsageInBytes, server.limits.disk);
    }

    const diskLimit = server.limits.disk !== 0 ? bytesToString(mbToBytes(server.limits.disk)) : t('server.unlimited');
    const memoryLimit =
        server.limits.memory !== 0 ? bytesToString(mbToBytes(server.limits.memory)) : t('server.unlimited');
    const cpuLimit = server.limits.cpu !== 0 ? server.limits.cpu + ' %' : t('server.unlimited');

    const statusDot =
        !stats?.status || stats.status === 'offline'
            ? 'bg-danger'
            : stats.status === 'running'
              ? 'bg-success'
              : 'bg-yellow-500';

    const openCategory = (event: { preventDefault: () => void; stopPropagation: () => void }) => {
        event.preventDefault();
        event.stopPropagation();
        if (onMove) onMove();
        else setCategoryModalVisible(true);
    };

    return (
        <React.Fragment>
            {showCategory && (
                <ChangeCategoryModal
                    server={server}
                    visible={isCategoryModalVisible}
                    onDismissed={() => {
                        setCategoryModalVisible(false);
                        onCategoryChanged?.();
                    }}
                />
            )}
            <Link
                onClick={(event) => {
                    if (
                        !event.defaultPrevented &&
                        event.button === 0 &&
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.shiftKey &&
                        !event.altKey
                    ) {
                        prepareServer(server.id);
                    }
                }}
                onPointerEnter={preloadServerConsole}
                onFocus={preloadServerConsole}
                onTouchStart={preloadServerConsole}
                ref={ref}
                to={`/server/${server.id}`}
                className={`group grid grid-cols-12 items-center gap-4 rounded-xl border border-gray-800 bg-gray-900/50 p-4 text-gray-200 no-underline transition-colors hover:border-gray-600 hover:bg-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    className || ''
                }`}
            >
                {/* Icon, name, category, description */}
                <div className='col-span-12 flex min-w-0 items-center gap-4 sm:col-span-5 lg:col-span-5'>
                    <div className='relative shrink-0'>
                        <img
                            src={server.eggImage ? server.eggImage : '/reviactyl/icon.png'}
                            alt=''
                            className='size-12 rounded-lg border border-gray-800 bg-gray-950 p-1.5'
                        />
                        <span
                            className={`absolute -end-1 -bottom-1 size-3.5 rounded-full ring-2 ring-gray-900 ${statusDot}`}
                            aria-hidden='true'
                        />
                    </div>
                    <div className='min-w-0'>
                        <p className='m-0 truncate text-base font-semibold text-gray-50'>{server.name}</p>
                        <div className='mt-1 flex flex-wrap items-center gap-2'>
                            {(showCategory || onMove) && (
                                <div
                                    role='button'
                                    tabIndex={0}
                                    aria-label={onMove ? `${t('folders.move-server')}: ${server.name}` : undefined}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') openCategory(event);
                                    }}
                                    onClick={openCategory}
                                    className='inline-block cursor-pointer rounded-full border px-2 py-0.5 text-[11px] leading-4 transition hover:brightness-110'
                                    style={
                                        server.category
                                            ? {
                                                  backgroundColor: `color-mix(in srgb, ${server.category.color || '#3b82f6'} 20%, transparent)`,
                                                  borderColor: `color-mix(in srgb, ${server.category.color || '#3b82f6'} 25%, transparent)`,
                                                  color: `color-mix(in srgb, ${server.category.color || '#3b82f6'} 25%, rgb(var(--color-100)))`,
                                              }
                                            : {
                                                  backgroundColor: 'var(--color-gray-800)',
                                                  borderColor: 'var(--color-gray-700)',
                                                  color: 'var(--color-gray-400)',
                                              }
                                    }
                                >
                                    {server.category
                                        ? server.category.name
                                        : t(onMove ? 'folders.home' : 'categories.set-category')}
                                </div>
                            )}

                            {!!server.description && (
                                <p className='m-0 truncate text-sm text-gray-400'>{server.description}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Address */}
                <div className='hidden min-w-0 lg:col-span-2 lg:block'>
                    <Blur dir='ltr' className='block truncate text-sm text-gray-300'>
                        {server.allocations
                            .filter((alloc) => alloc.isDefault)
                            .map((allocation) => (
                                <React.Fragment key={allocation.ip + allocation.port.toString()}>
                                    {allocation.alias || ip(allocation.ip)}:{allocation.port}
                                </React.Fragment>
                            ))}
                    </Blur>
                </div>

                {/* Resources or status */}
                <div className='col-span-7 hidden sm:flex lg:col-span-5'>
                    {!stats || isSuspended || server.isNodeUnderMaintenance ? (
                        <div className='flex w-full items-center justify-end'>
                            {isSuspended ? (
                                <StatusPill tone='danger'>
                                    {server.status === 'suspended' ? t('server.suspended') : t('server.connection-error')}
                                </StatusPill>
                            ) : server.isNodeUnderMaintenance ? (
                                <StatusPill tone='warning'>{t('server.maintenance')}</StatusPill>
                            ) : server.isTransferring || server.status ? (
                                <StatusPill tone='neutral'>
                                    {server.isTransferring
                                        ? t('server.transferring')
                                        : server.status === 'installing'
                                          ? t('server.installing')
                                          : server.status === 'restoring_backup'
                                            ? t('server.restoring-backup')
                                            : t('server.unavailable')}
                                </StatusPill>
                            ) : (
                                <Spinner size={'small'} />
                            )}
                        </div>
                    ) : (
                        <div className='flex w-full gap-4'>
                            <Usage
                                icon={RiCpuLine}
                                alarm={alarms.cpu}
                                value={`${stats.cpuUsagePercent.toFixed(2)} %`}
                                limit={cpuLimit}
                            />
                            <Usage
                                icon={RiRam2Line}
                                alarm={alarms.memory}
                                value={bytesToString(stats.memoryUsageInBytes)}
                                limit={memoryLimit}
                            />
                            <Usage
                                icon={RiHardDrive2Line}
                                alarm={alarms.disk}
                                value={bytesToString(stats.diskUsageInBytes)}
                                limit={diskLimit}
                            />
                        </div>
                    )}
                </div>
            </Link>
        </React.Fragment>
    );
};
