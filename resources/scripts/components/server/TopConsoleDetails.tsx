import { ServerContext } from '@/state/server';
import PowerButtons from '@/components/server/console/PowerButtons';
import Can from '@/reviactyl/elements/Can';
import { useStoreState } from 'easy-peasy';
import { useTranslation } from 'react-i18next';
import { RiExternalLinkLine } from 'react-icons/ri';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';
import ContentContainer from '@/reviactyl/elements/ContentContainer';
import { Title } from '@/reviactyl/ui/Title';

const statusStyles: Record<string, { dot: string; text: string }> = {
    running: { dot: 'bg-success', text: 'text-success' },
    offline: { dot: 'bg-danger', text: 'text-danger-text' },
    starting: { dot: 'bg-yellow-500', text: 'text-yellow-400' },
    stopping: { dot: 'bg-yellow-500', text: 'text-yellow-400' },
};

const TopConsoleDetails = () => {
    const { t } = useTranslation('server/index');

    const name = ServerContext.useStoreState((state) => state.server.data?.name);
    const status = ServerContext.useStoreState((state) => state.status.value);
    const serverId = ServerContext.useStoreState((state) => state.server.data?.internalId);
    const accountRootAdmin = useStoreState(
        (state) => state.user.data!.rootAdmin || state.user.data!.rolePermissions.includes('servers.update'),
    );
    const { session } = useSubuserPreview();
    const rootAdmin = accountRootAdmin && !session;

    const style = (status && statusStyles[status]) || { dot: 'bg-gray-500', text: 'text-gray-400' };
    const statusLabel = status
        ? t(`status.${status}`, { defaultValue: status.charAt(0).toUpperCase() + status.slice(1) })
        : '…';

    return (
        <ContentContainer className='relative z-10'>
            <div className='flex flex-col gap-4 p-4! sm:p-5 md:flex-row md:items-center md:justify-between'>
                <div className='flex min-w-0 items-center gap-3'>
                    <Title className='text-4xl mb-2'>{name}</Title>
                    <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-800 bg-gray-900/50 px-2.5 py-1 text-xs font-medium ${style.text}`}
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
                            className='shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-800 hover:text-gray-50'
                        >
                            <RiExternalLinkLine className='size-5' />
                        </a>
                    )}
                </div>
                <Can action={['control.start', 'control.stop', 'control.restart']} matchAny>
                    <PowerButtons className='grid shrink-0 grid-cols-3 gap-2' />
                </Can>
            </div>
        </ContentContainer>
    );
};

export default TopConsoleDetails;
