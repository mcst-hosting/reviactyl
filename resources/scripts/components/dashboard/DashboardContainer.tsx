import { useEffect, useState, useMemo, useRef } from 'react';
import { Server } from '@/api/server/getServer';
import getServers from '@/api/getServers';
import Spinner from '@/reviactyl/elements/Spinner';
import PageContentBlock from '@/reviactyl/elements/PageContentBlock';
import useFlash from '@/plugins/useFlash';
import { useStoreState } from 'easy-peasy';
import { usePersistedState } from '@/plugins/usePersistedState';
import Switch from '@/reviactyl/elements/Switch';
import useSWR, { useSWRConfig } from 'swr';
import { PaginatedResult } from '@/api/http';
import Pagination from '@/reviactyl/elements/Pagination';
import { useLocation } from 'react-router-dom';
import useModernHeaders from '@/reviactyl/ui/useModernHeaders';
import { RiEmotionSadLine, RiFilter3Line, RiUserSettingsLine } from 'react-icons/ri';
import { useTranslation } from 'react-i18next';
import getServerCategories from '@/api/account/getServerCategories';
import getClientEggs, { type ClientEgg } from '@/api/getClientEggs';
import CategorySection from '@/components/dashboard/CategorySection';
import CategoryManagerModal from '@/components/dashboard/CategoryManagerModal';
import { LayoutContainer, ServerLayout } from '@/components/dashboard/ServerLayout';
import Select from '@/reviactyl/elements/Select';
import { Button } from '@/reviactyl/components/button';
import { ExtensionSlot } from '@/extensions/ExtensionSlot';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';
import SearchContainer from '@/components/dashboard/search/SearchContainer';
import clsx from 'clsx';
import FolderView from '@/components/dashboard/FolderView';
import MoveServersModal from '@/components/dashboard/MoveServersModal';
import MoveFolderModal from '@/components/dashboard/MoveFolderModal';
import { ServerCategory } from '@/api/account/getServerCategories';
import FolderFormModal from './FolderFormModal';
import DeleteFolderModal from './DeleteFolderModal';
import { folderTree, folderPath } from './folderTree';
import { ServerResourcesContext, getServerResourceCache, resourceCacheScope } from '@/context/ServerResourcesContext';

const DashboardHeader = ({
    title,
    subtitle,
    children,
}: React.PropsWithChildren<{ title: string; subtitle: string }>) => (
    <div className='relative z-20 mb-4 flex flex-col gap-4 rounded-xl border border-gray-800 bg-gray-900/50 p-5 sm:p-7 md:flex-row md:items-center md:justify-between'>
        <div className='min-w-0'>
            <h1 className='truncate text-2xl font-bold tracking-tight text-gray-50 sm:text-3xl'>{title}</h1>
            <p className='mt-1 hidden text-sm text-gray-400 lg:block'>{subtitle}</p>
        </div>
        {children}
    </div>
);

const EmptyState = ({ children }: React.PropsWithChildren) => (
    <div className='col-span-1 flex flex-col items-center justify-center gap-3 rounded-xl border border-gray-800 bg-gray-900/50 px-4 py-14 text-center lg:col-span-2'>
        <span className='flex size-14 items-center justify-center rounded-full bg-primary-500/10 text-accent'>
            <RiEmotionSadLine className='size-7' aria-hidden='true' />
        </span>
        <p className='text-sm font-medium text-gray-400'>{children}</p>
    </div>
);

const DashboardContainer = () => {
    const modernHeaders = useModernHeaders();
    const { mutate: mutateCache } = useSWRConfig();
    const { t } = useTranslation('dashboard/index');
    const { search } = useLocation();
    const defaultPage = Number(new URLSearchParams(search).get('page') || '1');

    const [page, setPage] = useState(!isNaN(defaultPage) && defaultPage > 0 ? defaultPage : 1);
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const uuid = useStoreState((state) => state.user.data!.uuid);
    const accountRootAdmin = useStoreState(
        (state) =>
            state.user.data!.rootAdmin ||
            state.user.data!.rolePermissions.some((permission) =>
                ['servers.read', 'servers.update'].includes(permission),
            ),
    );
    const layoutType = useStoreState((state) => state.designify.data!.layoutType);
    const organization = useStoreState((state) => state.designify.data!.serverOrganization);
    const { session } = useSubuserPreview();
    const folders = organization === 'folders' && !session;
    const rootAdmin = accountRootAdmin && !session;
    const [showOnlyAdmin, setShowOnlyAdmin] = usePersistedState(`${uuid}:show_all_servers`, false);
    const showAdminServers = rootAdmin && showOnlyAdmin;

    const [isModalVisible, setModalVisible] = useState(false);
    const [movingServer, setMovingServer] = useState<Server | null>(null);
    const [movingFolder, setMovingFolder] = useState<ServerCategory | null>(null);
    const [editingFolder, setEditingFolder] = useState<ServerCategory | null>(null);
    const [deletingFolder, setDeletingFolder] = useState<ServerCategory | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [selectedEgg, setSelectedEgg] = useState<ClientEgg | null>(null);
    const selectedEggId = selectedEgg?.id ?? null;
    const [eggFilterOpen, setEggFilterOpen] = useState(false);
    const eggFilterRef = useRef<HTMLDivElement>(null);
    const {
        data: categories,
        mutate: mutateCategories,
        error: categoryError,
    } = useSWR(session ? null : '/api/client/account/categories', getServerCategories, { revalidateIfStale: false });
    useEffect(() => {
        if (
            folders &&
            categories &&
            !categoryError &&
            selectedCategory !== 'all' &&
            selectedCategory !== 'primary' &&
            !categories.some((folder) => folder.uuid === selectedCategory)
        ) {
            setSelectedCategory('all');
            setPage(1);
        }
    }, [folders, categories, categoryError, selectedCategory]);

    const activeCategory =
        showAdminServers || (folders && categoryError)
            ? 'all'
            : folders && selectedCategory === 'all'
              ? 'primary'
              : selectedCategory;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (eggFilterRef.current && !eggFilterRef.current.contains(event.target as Node)) {
                setEggFilterOpen(false);
            }
        };

        if (eggFilterOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [eggFilterOpen]);

    const eggsKey = showAdminServers ? ['/api/client/eggs', 'admin'] : '/api/client/eggs';
    const { data: eggs } = useSWR(eggsKey, () => getClientEggs(showAdminServers ? 'admin' : undefined), {
        revalidateIfStale: false,
    });
    const eggOptions =
        selectedEgg && !eggs?.some((egg) => egg.id === selectedEgg.id) ? [...(eggs ?? []), selectedEgg] : (eggs ?? []);

    const { data: servers, error } = useSWR<PaginatedResult<Server>>(
        ['/api/client/servers', showAdminServers, page, activeCategory, selectedEggId],
        () =>
            getServers({
                page,
                type: showAdminServers ? 'admin' : undefined,
                'filter[category_uuid]':
                    activeCategory === 'all' ? undefined : activeCategory === 'primary' ? 'null' : activeCategory,
                eggId: selectedEggId ?? undefined,
            }),
    );

    const refreshServerLists = () =>
        mutateCache((key) => Array.isArray(key) && key[0] === '/api/client/servers', undefined, { revalidate: true });

    useEffect(() => {
        if (!servers) return;

        if (servers.pagination.currentPage > 1 && !servers.items.length) {
            setPage(1);
        }
    }, [servers?.pagination.currentPage, servers?.items.length]);

    useEffect(() => {
        setPage(1);
    }, [selectedEggId]);

    useEffect(() => {
        // Don't use react-router to handle changing this part of the URL, otherwise it
        // triggers a needless re-render. We just want to track this in the URL incase the
        // user refreshes the page.
        window.history.replaceState(null, document.title, `/${page <= 1 ? '' : `?page=${page}`}`);
    }, [page]);

    useEffect(() => {
        if (error) clearAndAddHttpError({ key: 'dashboard', error });
        if (!error) clearFlashes('dashboard');
    }, [error]);

    const groupedServers = useMemo(() => {
        if (!servers) return {};

        const groups = (servers.items || []).reduce(
            (acc, server) => {
                const catUuid = server.category?.uuid || 'primary';

                if (!acc[catUuid]) acc[catUuid] = [];
                acc[catUuid].push(server);

                return acc;
            },
            {} as Record<string, Server[]>,
        );

        // If a specific category is selected, only keep that group
        if (selectedCategory !== 'all') {
            return { [selectedCategory]: groups[selectedCategory] || [] };
        }

        return groups;
    }, [servers, selectedCategory]);

    const categoryRanks = useMemo(
        () => new Map(categories ? folderTree(categories).map(({ folder }, index) => [folder.uuid, index]) : []),
        [categories],
    );

    const sortedCategorySlugs = useMemo(() => {
        const slugs = Object.keys(groupedServers);

        if (categories) {
            return slugs.sort((a, b) => {
                if (a === 'primary') return 1;
                if (b === 'primary') return -1;

                return (categoryRanks.get(a) ?? -1) - (categoryRanks.get(b) ?? -1);
            });
        }

        return slugs;
    }, [groupedServers, categories, categoryRanks]);

    return (
        <PageContentBlock
            inset={modernHeaders}
            className={modernHeaders ? undefined : 'pr-2'}
            title={t('title')}
            showFlashKey='dashboard'
        >
            {!session && <ExtensionSlot name='dashboard:above' />}

            {!session && !folders && (
                <CategoryManagerModal
                    visible={isModalVisible}
                    folders={folders}
                    currentFolder={selectedCategory}
                    onDismissed={() => setModalVisible(false)}
                    onCategoryChanged={() => {
                        setPage(1);
                        mutateCategories().then((updated) => {
                            if (
                                updated &&
                                selectedCategory !== 'all' &&
                                selectedCategory !== 'primary' &&
                                !updated.some((folder) => folder.uuid === selectedCategory)
                            )
                                setSelectedCategory('all');
                        });
                        refreshServerLists();
                    }}
                />
            )}

            <DashboardHeader
                title={showAdminServers ? t('servers-admin.title') : t('servers-user.title')}
                subtitle={showAdminServers ? t('servers-admin.subtitle') : t('servers-user.subtitle')}
            >
                {!session && (
                    <div className='flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto'>
                        <div className='flex flex-row flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-4 sm:gap-0 w-full sm:w-auto sm:space-x-4'>
                            {layoutType === 'modern' && (
                                <div className='w-full sm:w-auto'>
                                    <SearchContainer />
                                </div>
                            )}
                            {rootAdmin && (
                                <div className='flex shrink-0 items-center justify-between gap-2'>
                                    <p className='uppercase text-xs text-gray-300 whitespace-nowrap'>
                                        {showAdminServers ? t('other-servers') : t('your-servers')}
                                    </p>

                                    <Switch
                                        name='show_all_servers'
                                        defaultChecked={showOnlyAdmin}
                                        onChange={() => {
                                            setShowOnlyAdmin((s) => !s);
                                            setEggFilterOpen(false);
                                        }}
                                    />
                                </div>
                            )}

                            <div className='relative ms-auto sm:ms-0 flex shrink-0 items-center sm:border-s sm:border-gray-800 sm:ps-4 gap-x-1'>
                                {!folders && (
                                    <div>
                                        <Button.Text
                                            type='button'
                                            onClick={() => setModalVisible(true)}
                                            className='p-2!'
                                            title={t('categories.manage')}
                                            aria-label={t('categories.manage')}
                                        >
                                            <RiUserSettingsLine className='size-5' />
                                        </Button.Text>
                                    </div>
                                )}

                                <div>
                                    <Button.Text
                                        type='button'
                                        onClick={() => setEggFilterOpen((o) => !o)}
                                        className={clsx(
                                            'p-2!',
                                            (selectedEggId !== null ||
                                                (!showAdminServers && selectedCategory !== 'all')) &&
                                                'bg-reviactyl! text-on-primary!',
                                        )}
                                        title={t('filter-label')}
                                        aria-label={t('filter-label')}
                                        aria-expanded={eggFilterOpen}
                                    >
                                        <RiFilter3Line className='size-5' />
                                    </Button.Text>

                                    {eggFilterOpen && (
                                        <div
                                            ref={eggFilterRef}
                                            className='absolute end-0 top-full z-10 mt-1.5 min-w-56 rounded-xl border border-gray-800 bg-gray-900 p-2 shadow-lg'
                                        >
                                            {eggOptions.length > 0 || (showAdminServers && Array.isArray(eggs)) ? (
                                                <div className='mb-2 border-b border-gray-800 pb-2'>
                                                    <p className='px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400'>
                                                        {t('eggs.filter-label')}
                                                    </p>

                                                    <Select
                                                        className='w-full'
                                                        value={selectedEggId ?? ''}
                                                        onChange={(e) => {
                                                            setSelectedEgg(
                                                                eggOptions.find(
                                                                    (egg) => egg.id === Number(e.target.value),
                                                                ) ?? null,
                                                            );
                                                            setEggFilterOpen(false);
                                                        }}
                                                        aria-label={t('eggs.filter-label')}
                                                    >
                                                        <option value=''>{t('eggs.all')}</option>

                                                        {eggOptions.map((egg) => (
                                                            <option key={egg.id} value={egg.id}>
                                                                {egg.name}
                                                            </option>
                                                        ))}
                                                    </Select>
                                                </div>
                                            ) : null}

                                            {!showAdminServers && !folders && (
                                                <div>
                                                    <p className='px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400'>
                                                        {t('categories.filter-label')}
                                                    </p>

                                                    <Select
                                                        value={selectedCategory}
                                                        onChange={(e) => {
                                                            setSelectedCategory(e.target.value);
                                                            setPage(1);
                                                        }}
                                                        aria-label={t('categories.all-categories')}
                                                    >
                                                        <option value='all'>{t('categories.all-categories')}</option>

                                                        {categories?.map((cat) => {
                                                            const maxLen = 40;
                                                            const label =
                                                                cat.name.length <= maxLen
                                                                    ? cat.name
                                                                    : cat.name.slice(0, maxLen - 3) + '...';

                                                            return (
                                                                <option
                                                                    key={cat.uuid}
                                                                    value={cat.uuid}
                                                                    title={cat.name}
                                                                >
                                                                    {label}
                                                                </option>
                                                            );
                                                        })}

                                                        <option value='primary'>{t('categories.primary')}</option>
                                                    </Select>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </DashboardHeader>

            {folders && !showAdminServers && (
                <FolderView
                    categories={categories}
                    error={!!categoryError}
                    onRetry={() => mutateCategories()}
                    selected={selectedCategory}
                    onSelect={(category) => {
                        setSelectedCategory(category);
                        setPage(1);
                    }}
                    onManage={() => setModalVisible(true)}
                    onMoveFolder={setMovingFolder}
                    onDeleteFolder={setDeletingFolder}
                    onEditFolder={setEditingFolder}
                />
            )}

            {folders && !session && (isModalVisible || editingFolder) && (
                <FolderFormModal
                    folder={editingFolder || undefined}
                    parent={selectedCategory}
                    onDismissed={() => {
                        setModalVisible(false);
                        setEditingFolder(null);
                    }}
                    onSaved={async () => {
                        await mutateCategories();
                        await refreshServerLists();
                    }}
                />
            )}
            {deletingFolder && (
                <DeleteFolderModal
                    folder={deletingFolder}
                    onDismissed={() => setDeletingFolder(null)}
                    onDeleted={async () => {
                        await mutateCategories();
                        await refreshServerLists();
                    }}
                />
            )}

            {movingServer && folders && !showAdminServers && (
                <MoveServersModal
                    categories={categories}
                    server={movingServer}
                    onDismissed={() => {
                        setMovingServer(null);
                    }}
                    onSaved={refreshServerLists}
                />
            )}

            {movingFolder && categories && (
                <MoveFolderModal
                    folder={movingFolder}
                    folders={categories}
                    onDismissed={() => setMovingFolder(null)}
                    onSaved={() => mutateCategories()}
                />
            )}

            {!servers ? (
                <Spinner centered size='large' />
            ) : (
                <div>
                    <Pagination data={servers} onPageSelect={setPage}>
                        {() => {
                            const items = servers.items || [];

                            if (items.length === 0) {
                                return (
                                    <EmptyState>{selectedEggId !== null
                                                ? t('eggs.no-servers-for-egg')
                                                : showAdminServers
                                                  ? t('no-other-servers')
                                                  : folders
                                                    ? t(
                                                          activeCategory === 'primary'
                                                              ? 'folders.home-empty'
                                                              : 'folders.folder-empty',
                                                      )
                                                    : t('no-servers')}</EmptyState>
                                );
                            }

                            if (showAdminServers || folders) {
                                return (
                                    <LayoutContainer>
                                        {items.map((server, index) => (
                                            <ServerLayout
                                                key={server.uuid}
                                                server={server}
                                                className={index > 0 ? 'mt-2' : undefined}
                                                showCategory={false}
                                                onMove={
                                                    folders && !showAdminServers
                                                        ? () => setMovingServer(server)
                                                        : undefined
                                                }
                                            />
                                        ))}
                                    </LayoutContainer>
                                );
                            }

                            return sortedCategorySlugs.length > 0 ? (
                                sortedCategorySlugs.map((slug) => (
                                    <CategorySection
                                        key={slug}
                                        category={categories?.find((c) => c.uuid === slug) || null}
                                        label={folderPath(categories || [], slug)
                                            .map((folder) => folder.name)
                                            .join(' / ')}
                                        servers={groupedServers[slug] || []}
                                        showOnlyAdmin={showAdminServers || false}
                                        showCategory={!session}
                                        onCategoryChanged={refreshServerLists}
                                    />
                                ))
                            ) : (
                                <EmptyState>{t('no-servers')}</EmptyState>
                            );
                        }}
                    </Pagination>
                </div>
            )}

            <ExtensionSlot name='dashboard:below' />
        </PageContentBlock>
    );
};

export default () => {
    const uuid = useStoreState((state) => state.user.data!.uuid);
    const { session } = useSubuserPreview();
    const resourceCache = useMemo(
        () => getServerResourceCache(resourceCacheScope(uuid, session?.uuid)),
        [uuid, session?.uuid],
    );

    return (
        <ServerResourcesContext.Provider value={resourceCache}>
            <DashboardContainer />
        </ServerResourcesContext.Provider>
    );
};
