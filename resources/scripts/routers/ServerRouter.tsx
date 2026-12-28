import { ExtensionLayout } from '@/extensions/ExtensionLayout';
import { Fragment, useEffect, useState } from 'react';
import { Route, Routes, useParams, useLocation, matchRoutes } from 'react-router-dom';
import Navigate from '@/reviactyl/components/Navigate';

import TransferListener from '@/components/server/TransferListener';
import WebsocketHandler from '@/components/server/WebsocketHandler';
import { ServerContext } from '@/state/server';
import Can from '@/reviactyl/elements/Can';
import Spinner from '@/reviactyl/elements/Spinner';
import { NotFound, ServerError } from '@/reviactyl/elements/ScreenBlock';
import { httpErrorToHuman } from '@/api/http';
import { useStoreState } from 'easy-peasy';
import InstallListener from '@/components/server/InstallListener';
import ErrorBoundary from '@/reviactyl/elements/ErrorBoundary';
import ConflictStateRenderer from '@/components/server/ConflictStateRenderer';
import PermissionRoute from '@/reviactyl/elements/PermissionRoute';
import routes, { loadScreenNamespaces } from '@/routers/routes';
import warmRoutes from '@/routers/warmRoutes';
import { Sidebar } from '@/reviactyl/components/Layout';
import { RiExternalLinkLine } from 'react-icons/ri';
import { RouterContainer } from '@/reviactyl/ui/RouterContainer';
import TopServerDetails from '@/components/server/TopServerDetails';
import Announcement from '@/reviactyl/ui/Announcement';
import MaintenanceAlert from '@/reviactyl/ui/MaintenanceAlert';
import Maintenance from '@/reviactyl/ui/Maintenance';
import { useTranslation } from 'react-i18next';
import { DesignifySidebarButton } from '@/state/designify';
import { ExtensionSlot } from '@/extensions/ExtensionSlot';
import { useExtensionRoutes } from '@/extensions/useExtensionRoutes';
import { useExtensions } from '@/extensions/useExtensions';
import { resolveExtensionIcon } from '@/extensions/iconResolver';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';
import { motion } from 'framer-motion';
import TopConsoleDetails from '@/components/server/TopConsoleDetails';
import ServerBillingCard from '@/components/server/billing/ServerBillingCard';

const MC_TAG = /\s*\(MC\)\s*/i;

const splitMinecraftTag = (label: string) => ({
    label: label.replace(MC_TAG, ' ').trim(),
    isMinecraft: MC_TAG.test(label),
});

const MinecraftBadge = () => (
    <span
        className='ms-auto inline-flex h-5 shrink-0 items-center rounded border border-gray-700 bg-gray-800 px-1'
        title='Minecraft'
    >
        <img src='/mcst/minecraft.png' alt='Minecraft' className='size-3 [image-rendering:pixelated]' />
    </span>
);

interface NavItemProps {
    route: any;
}

const NavItem = ({ route }: NavItemProps) => {
    const { t } = useTranslation('routes');
    const params = useParams<{ id: string }>();

    const nestId = ServerContext.useStoreState((state) => state.server.data?.nestId);
    const eggId = ServerContext.useStoreState((state) => state.server.data?.eggId);

    const allowed =
        (route.nestIds && route.nestIds.includes(nestId ?? 0)) ||
        (route.eggIds && route.eggIds.includes(eggId ?? 0)) ||
        (route.nestId && route.nestId === nestId) ||
        (route.eggId && route.eggId === eggId) ||
        (!route.eggIds && !route.nestIds && !route.nestId && !route.eggId);

    if (!allowed) return null;

    const { label, isMinecraft } = splitMinecraftTag(route.name ? t(route.name) : '');

    return (
        <Navigate
            id={route.name}
            to={`/server/${params.id}/${(route.path ?? route.route).replace(/\/\*$/, '')}`}
            onPointerEnter={() => void route.component.preload?.().catch(() => undefined)}
            onFocus={() => void route.component.preload?.().catch(() => undefined)}
            onTouchStart={() => void route.component.preload?.().catch(() => undefined)}
            end={route.end ?? false}
        >
            <span className='flex w-full items-center'>
                {route.icon && <route.icon className='w-5 me-1' />}
                {label}
                {isMinecraft && <MinecraftBadge />}
            </span>
        </Navigate>
    );
};

const ServerNavigation = () => {
    const { t } = useTranslation('server/index');
    const { t: tr } = useTranslation('routes');
    const params = useParams<{ id: string }>();
    const serverNestId = ServerContext.useStoreState((state) => state.server.data?.nestId);
    const serverEggId = ServerContext.useStoreState((state) => state.server.data?.eggId);
    const { data: extensionData } = useExtensions();
    const customSidebarButtons = useStoreState((state) => state.designify.data?.sidebarButtons ?? []);
    const { session } = useSubuserPreview();
    const normalizedSidebarButtons = (Array.isArray(customSidebarButtons) ? customSidebarButtons : []).filter(
        (button): button is DesignifySidebarButton =>
            typeof button?.label === 'string' &&
            button.label.trim().length > 0 &&
            typeof button?.url === 'string' &&
            button.url.trim().length > 0,
    );

    const serverExtensionRoutes = (Array.isArray(extensionData) ? extensionData : []).flatMap((extension) =>
        (extension.frontend?.routes?.serverRouter ?? [])
            .filter((route) => {
                const routeEggId = route.eggId ?? route.egg_id;
                const routeNestId = route.nestId ?? route.nest_id;
                const routeEggIds = route.eggIds ?? route.egg_ids;
                const routeNestIds = route.nestIds ?? route.nest_ids;

                const hasGuards =
                    routeEggId !== undefined ||
                    routeNestId !== undefined ||
                    Array.isArray(routeEggIds) ||
                    Array.isArray(routeNestIds);

                if (!hasGuards) return true;
                if (routeEggId !== undefined && routeEggId === serverEggId) return true;
                if (routeNestId !== undefined && routeNestId === serverNestId) return true;
                if (Array.isArray(routeEggIds) && serverEggId !== undefined && routeEggIds.includes(serverEggId)) {
                    return true;
                }

                if (Array.isArray(routeNestIds) && serverNestId !== undefined && routeNestIds.includes(serverNestId)) {
                    return true;
                }

                return false;
            })
            .filter((route) => typeof route?.path === 'string' && route.path.trim().length > 0)
            .map((route, index) => ({
                id: `${extension.id}-server-${index}`,
                label:
                    typeof route?.label === 'string' && route.label.trim().length > 0
                        ? route.label
                        : `${extension.name} Route`,
                permission: route?.permission,
                path: route.path,
                icon: resolveExtensionIcon(
                    typeof route?.icon === 'string' && route.icon.trim().length > 0 ? route.icon : undefined,
                ),
            })),
    );

    return (
        <>
            {[
                { label: t('control'), routes: routes.server.control },
                { label: t('management'), routes: routes.server.management },
                { label: t('administration'), routes: routes.server.administration },
            ].map(({ label, routes }) => (
                <div key={label}>
                    <span className='label'>{label}</span>

                    {routes
                        .filter((route) => !!route.name)
                        .map((route) => (
                            <Fragment key={route.path ?? route.route}>
                                {route.permission ? (
                                    <Can action={route.permission} matchAny>
                                        <NavItem route={route} />
                                    </Can>
                                ) : (
                                    <NavItem route={route} />
                                )}
                            </Fragment>
                        ))}
                </div>
            ))}

            {!session && serverExtensionRoutes.length > 0 && (
                <div>
                    <span className='label'>{tr('sidebar.extensions')}</span>
                    {serverExtensionRoutes.map((route) => {
                        const normalizedPath = route.path.replace(/^\/+/, '');
                        const to = route.path.startsWith('/server/')
                            ? route.path
                            : `/server/${params.id ?? ''}/${normalizedPath}`.replace(/\/+/g, '/');

                        const { label, isMinecraft } = splitMinecraftTag(route.label);
                        const item = (
                            <Navigate id={`ext:${route.id}`} to={to}>
                                <span className='flex w-full items-center'>
                                    {route.icon.component ? <route.icon.component className='w-4 h-4 me-2' /> : null}
                                    {label}
                                    {isMinecraft && <MinecraftBadge />}
                                </span>
                            </Navigate>
                        );

                        if (route.permission) {
                            return (
                                <Can key={route.id} action={route.permission} matchAny>
                                    {item}
                                </Can>
                            );
                        }

                        return <Fragment key={route.id}>{item}</Fragment>;
                    })}
                </div>
            )}

            {!session && normalizedSidebarButtons.length > 0 && (
                <div>
                    <span className='label'>{tr('sidebar.more')}</span>
                    {normalizedSidebarButtons.map((button, index) => (
                        <a
                            key={`${button.url}-${index}`}
                            href={button.url}
                            target={button.newTab === true ? '_blank' : undefined}
                            rel={button.newTab === true ? 'noopener noreferrer' : undefined}
                        >
                            <span className='flex items-center'>
                                <RiExternalLinkLine className='w-4 h-4 me-2' />
                                {button.label}
                            </span>
                        </a>
                    ))}
                </div>
            )}
        </>
    );
};

/**
 * Renders the server interface, including navigation, server pages, and route-aware content.
 */
export default function ServerRouter() {
    const params = useParams<{ id: string }>();
    const location = useLocation();

    const isUnderMaintenance = useStoreState((state) => state.designify.data?.isUnderMaintenance);
    const accountRootAdmin = useStoreState((state) => state.user.data?.rootAdmin);
    const { session } = useSubuserPreview();
    const rootAdmin = accountRootAdmin && !session;

    const [error, setError] = useState('');
    const [serverNotFound, setServerNotFound] = useState(false);
    const [isSidebarOpen, setSidebarOpen] = useState(false);

    const id = ServerContext.useStoreState((state) => state.server.data?.id);
    const server = ServerContext.useStoreState((state) => state.server.data);
    const uuid = ServerContext.useStoreState((state) => state.server.data?.uuid);
    const sidebarBilling = !session && server?.isOwner && server.uuid ? <ServerBillingCard serverUuid={server.uuid} /> : undefined;
    const ready =
        !!uuid &&
        !!id &&
        (params.id === id ||
            params.id === uuid ||
            params.id === server?.identifier ||
            params.id === server?.__deprecatedUuidShort);
    const inConflictState = ServerContext.useStoreState((state) => state.server.inConflictState);

    const serverNestId = ServerContext.useStoreState((state) => state.server.data?.nestId);
    const serverEggId = ServerContext.useStoreState((state) => state.server.data?.eggId);

    const getServer = ServerContext.useStoreActions((actions) => actions.server.getServer);
    const clearServerState = ServerContext.useStoreActions((actions) => actions.clearServerState);

    useEffect(() => {
        setSidebarOpen(false);
    }, [location]);

    useEffect(() => () => clearServerState(), []);

    useEffect(() => {
        if (!params.id) return;

        let active = true;
        setError('');
        setServerNotFound(false);

        getServer(params.id).catch((error) => {
            if (!active) return;
            console.error(error);
            if (error?.response?.status === 404) {
                setServerNotFound(true);
            } else {
                setError(httpErrorToHuman(error));
            }
        });

        return () => {
            active = false;
            clearServerState();
        };
    }, [params.id]);

    const allRoutes = [...routes.server.control, ...routes.server.management, ...routes.server.administration];

    useEffect(
        () =>
            warmRoutes([
                () => loadScreenNamespaces(allRoutes),
                ...allRoutes.map((route) => route.component.preload),
                () => import('@/routers/loadRouter').then((routers) => routers.loadDashboardRouter()),
            ]),
        [],
    );

    useEffect(() => {
        const pathname = location.pathname.replace(/^\/server\/[^/]+/, '') || '/';
        const matches = matchRoutes(
            allRoutes.map((route) => ({ path: route.route, handle: route })),
            pathname,
        );
        const preload = matches?.at(-1)?.route.handle.component.preload;
        if (preload) void preload().catch(() => undefined);
    }, [location.pathname]);

    const routeAllowed = (route: any) =>
        (route.nestIds && route.nestIds.includes(serverNestId ?? 0)) ||
        (route.eggIds && route.eggIds.includes(serverEggId ?? 0)) ||
        (route.nestId && route.nestId === serverNestId) ||
        (route.eggId && route.eggId === serverEggId) ||
        (!route.eggIds && !route.nestIds && !route.nestId && !route.eggId);

    const injectedRoutes = useExtensionRoutes('serverRouter', {
        eggId: serverEggId,
        nestId: serverNestId,
    });

    return (
        <Fragment>
            {isUnderMaintenance && !rootAdmin ? (
                <Maintenance />
            ) : (
                <RouterContainer shell>
                    {/* Padding keeps every panel border away from the screen edge */}
                    <div className='flex h-full w-full flex-col gap-2 p-2 lg:flex-row lg:gap-3 lg:p-3'>
                        {isSidebarOpen && (
                            <div
                                onClick={() => setSidebarOpen(false)}
                                data-wallpaper-backdrop
                                className='fixed inset-0 z-30 bg-scrim/40 backdrop-blur-xs lg:hidden'
                            />
                        )}

                        <motion.div
                            className='contents'
                            initial={{ opacity: 1 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.15, ease: 'easeIn' }}
                        >
                            {ready ? (
                                <ExtensionLayout
                                    name='server:sidebar'
                                    disabled={!!session}
                                    fallback={
                                        <Sidebar
                                            isOpen={isSidebarOpen}
                                            onToggle={() => setSidebarOpen((open) => !open)}
                                            sidebarFooter={sidebarBilling}
                                        >
                                            <ServerNavigation />
                                        </Sidebar>
                                    }
                                    componentProps={{
                                        isOpen: isSidebarOpen,
                                        onClose: () => setSidebarOpen(false),
                                        children: <ServerNavigation />,
                                        sidebarFooter: sidebarBilling,
                                    }}
                                    context={{ eggId: serverEggId, nestId: serverNestId }}
                                />
                            ) : (
                                <Sidebar isOpen={isSidebarOpen} onToggle={() => setSidebarOpen((open) => !open)}>
                                    <div aria-busy='true' className='mt-4 space-y-4 px-4'>
                                        {[0, 1, 2, 3, 4, 5].map((key) => (
                                            <div key={key} className='h-5 rounded-ui bg-gray-800' />
                                        ))}
                                    </div>
                                </Sidebar>
                            )}
                        </motion.div>

                        <section className='min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-gray-800 bg-gray-950'>
                            <div
                                className={`relative h-full w-full overflow-y-auto overscroll-contain pb-4`}
                            >
                                {!ready ? (
                                    serverNotFound ? (
                                        <NotFound />
                                    ) : error ? (
                                        <ServerError message={error} />
                                    ) : (
                                        <Spinner size='large' centered />
                                    )
                                ) : (
                                    <>
                                        <InstallListener />
                                        <TransferListener />
                                        <WebsocketHandler />

                                        {inConflictState &&
                                            (!rootAdmin || !location.pathname.endsWith(`/server/${id}/`)) ? (
                                            <ConflictStateRenderer />
                                        ) : (
                                            <ErrorBoundary>
                                                {(!/^\/server\/[^/]+\/?$/.test(location.pathname)) ? (
                                                    <TopServerDetails />
                                                ) : (
                                                    <div className='px-4'>
                                                        <TopConsoleDetails />
                                                    </div>
                                                )}
                                                <div className='px-4'>
                                                    {!session && (
                                                        <ExtensionSlot
                                                            name='server:router:above'
                                                            context={{
                                                                eggId: serverEggId,
                                                                nestId: serverNestId,
                                                            }}
                                                        />
                                                    )}
                                                    <Announcement placement='server' server={uuid} />
                                                    <MaintenanceAlert />

                                                    <Routes location={location}>
                                                        {allRoutes
                                                            .filter(routeAllowed)
                                                            .map(({ route, permission, component: Component }) => (
                                                                <Route
                                                                    key={route}
                                                                    path={route}
                                                                    element={
                                                                        <PermissionRoute permission={permission}>
                                                                            <Spinner.Suspense>
                                                                                <Component />
                                                                            </Spinner.Suspense>
                                                                        </PermissionRoute>
                                                                    }
                                                                />
                                                            ))}

                                                        {!session &&
                                                            injectedRoutes.map(({ path, element, permission }) => (
                                                                <Route
                                                                    key={`extension:${path}`}
                                                                    path={path}
                                                                    element={
                                                                        <PermissionRoute key={path} permission={permission}>
                                                                            {element}
                                                                        </PermissionRoute>
                                                                    }
                                                                />
                                                            ))}

                                                        <Route path='*' element={<NotFound />} />
                                                    </Routes>

                                                    {!session && (
                                                        <ExtensionSlot
                                                            name='server:router:below'
                                                            context={{
                                                                eggId: serverEggId,
                                                                nestId: serverNestId,
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </ErrorBoundary>
                                        )}
                                    </>
                                )}
                            </div>
                        </section>
                    </div>
                </RouterContainer>
            )}
        </Fragment>
    );
}
