import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '@/reviactyl/ui/Avatar';
import { useStoreState } from 'easy-peasy';
import { useTranslation } from 'react-i18next';
import useLogout from '@/plugins/useLogout';
import SpinnerOverlay from '@/reviactyl/elements/SpinnerOverlay';
import Logo from '@/reviactyl/ui/Logo';
import Tooltip from '@/reviactyl/elements/tooltip/Tooltip';
import {
    RiBankCardFill,
    RiCloseLine,
    RiExternalLinkLine,
    RiEyeFill,
    RiGamepadFill,
    RiLogoutBoxRFill,
    RiMenuLine,
} from 'react-icons/ri';
import { useSubuserPreview } from '@/context/SubuserPreviewContext';

const BILLING_URL = 'https://billing.mcst.io/dashboard';

interface SidebarProps {
    isOpen?: boolean;
    onToggle?: () => void;
    footer?: React.ReactNode;
    sidebarFooter?: React.ReactNode;
    children?: React.ReactNode;
}

interface NavbarProps {
    children: React.ReactNode;
}

const NavbarContainer = ({ children, className = '' }: React.HTMLAttributes<HTMLDivElement>) => (
    <div
        className={`fixed top-(--subuser-preview-offset,0px) inset-s-0 z-50 h-16 w-full transition duration-300 ${className}`}
    >
        {children}
    </div>
);

export const SideNavigation = ({ children, className = '' }: React.HTMLAttributes<HTMLDivElement>) => (
    <div
        className={`flex flex-col gap-1 [&_.label]:flex [&_.label]:items-center [&_.label]:px-3 [&_.label]:pt-3 [&_.label]:pb-1 [&_.label]:text-xs [&_.label]:font-semibold [&_.label]:uppercase [&_.label]:tracking-wider [&_.label]:text-gray-500 [&_a]:flex [&_a]:w-full [&_a]:items-center [&_a]:rounded-lg [&_a]:px-3 [&_a]:py-2.5 [&_a]:text-sm [&_a]:font-medium [&_a]:text-gray-400 [&_a]:transition-colors [&_a>span]:gap-2 [&_a_svg]:shrink-0 [&_a:hover]:bg-gray-800 [&_a:hover]:text-gray-50 [&_a:focus]:bg-primary-500/10 [&_a:focus]:text-accent [&_a.active]:bg-primary-500/10 [&_a.active]:text-accent ${className}`}
    >
        {children}
    </div>
);

export const SidebarModern = React.forwardRef<HTMLDivElement, SidebarProps>(
    ({ children, isOpen = false, onToggle, sidebarFooter }, ref) => {
        const { t } = useTranslation('dashboard/account');
        const { t: tNav } = useTranslation(['dashboard/account', 'server/index', 'server/console']);
        const adminAccess = useStoreState((state) => state.user.data!.adminAccess);
        const { isLoggingOut, onLogout } = useLogout();
        const sidebarLogout = useStoreState((state) => state.designify.data?.sidebarLogout);
        const { session } = useSubuserPreview();

        const railButton =
            'rounded-lg p-2.5 text-gray-400 transition-colors hover:bg-gray-900 hover:text-gray-50 cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reviactyl';

        return (
            <>
                <header className='flex shrink-0 items-center justify-between rounded-xl border border-gray-800 bg-gray-950 px-3 py-2 lg:hidden'>
                    <button
                        type='button'
                        onClick={onToggle}
                        aria-label={tNav(isOpen ? 'mobile-navigation.close-sidebar' : 'mobile-navigation.show-sidebar')}
                        aria-expanded={isOpen}
                        className='rounded-lg p-2 text-gray-300 hover:bg-gray-900'
                    >
                        {isOpen ? <RiCloseLine className='size-6' /> : <RiMenuLine className='size-6' />}
                    </button>
                    <Link to='/' className='flex items-center [&_img]:h-8 [&_img]:w-auto [&_svg]:h-8 [&_svg]:w-auto'>
                        <Logo nostyles />
                    </Link>
                    <span className='size-10' aria-hidden='true' />
                </header>

                <aside
                    ref={ref}
                    className={`fixed inset-y-0 inset-s-0 z-40 flex max-w-full gap-2 bg-gray-950 p-2 pt-[calc(0.5rem+var(--subuser-preview-offset,0px))] transition-all duration-200 lg:static lg:z-auto lg:shrink-0 lg:translate-x-0 lg:gap-3 lg:bg-transparent lg:p-0 ${isOpen ? '' : 'max-lg:invisible max-lg:-translate-x-full max-lg:rtl:translate-x-full'
                        }`}
                >
                    <SpinnerOverlay visible={isLoggingOut} />

                    <div className='flex w-16 shrink-0 flex-col overflow-hidden bg-gray-950'>
                        <Link
                            to='/'
                            className='flex shrink-0 justify-center py-4 [&_img]:h-9 [&_img]:w-auto [&_svg]:h-9 [&_svg]:w-auto'
                        >
                            <Logo nostyles />
                        </Link>

                        <nav className='flex flex-col overflow-y-auto'>
                            <div className='mt-auto flex flex-col items-center gap-2 py-3'>
                                <Tooltip content='Billing'>
                                    <a href={BILLING_URL} aria-label='Billing' className={railButton}>
                                        <RiBankCardFill className='size-6' />
                                    </a>
                                </Tooltip>
                                <Tooltip content='Game panel'>
                                    <Link
                                        to='/'
                                        aria-label='Game panel'
                                        aria-current='page'
                                        className={`${railButton} bg-gray-900 text-gray-50`}
                                    >
                                        <RiGamepadFill className='size-6' />
                                    </Link>
                                </Tooltip>
                            </div>
                        </nav>

                        <nav className='flex min-h-0 flex-1 flex-col overflow-y-auto'>
                            <div className='mt-auto flex flex-col items-center gap-1 py-3'>
                                {session ? (
                                    <Tooltip content={session.subuserEmail}>
                                        <span className='flex size-10 items-center justify-center rounded-full border border-amber-800/50 bg-amber-900/50'>
                                            <RiEyeFill className='size-5 text-amber-400' />
                                        </span>
                                    </Tooltip>
                                ) : (
                                    <>
                                        {adminAccess && (
                                            <Tooltip content='Admin'>
                                                {/* eslint-disable-next-line react/jsx-no-target-blank */}
                                                <a href='/admin' target='_blank' aria-label='Admin' className={railButton}>
                                                    <RiExternalLinkLine className='size-6' />
                                                </a>
                                            </Tooltip>
                                        )}
                                        {sidebarLogout && (
                                            <Tooltip content={t('overview.logout')}>
                                                <button
                                                    type='button'
                                                    onClick={onLogout}
                                                    aria-label={t('overview.logout')}
                                                    className={`${railButton} hover:text-danger-text`}
                                                >
                                                    <RiLogoutBoxRFill aria-hidden='true' className='size-6' />
                                                </button>
                                            </Tooltip>
                                        )}
                                        <Link to='/account' aria-label={t('overview.user')} className='mt-2'>
                                            <Avatar className='w-10' />
                                        </Link>
                                    </>
                                )}
                            </div>
                        </nav>
                    </div>
                    {sidebarFooter ? (
                        <div className='flex h-svh w-60 min-w-0 shrink-0 flex-col overflow-hidden'>
                            <div className='flex h-[calc(100svh-80px)] min-h-[calc(100svh-80px)] min-w-0 flex-col overflow-hidden rounded-xl border border-gray-800 bg-gray-900'>
                                <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5'>
                                    {children ? <SideNavigation>{children}</SideNavigation> : null}
                                </div>
                            </div>
                            <div className='h-20 shrink-0'>{sidebarFooter}</div>
                        </div>
                    ) : (
                        <div className='hidden w-60 min-w-0 flex-col overflow-hidden rounded-xl border border-gray-800 bg-gray-900 lg:flex'>
                            <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5'>
                                {children ? <SideNavigation>{children}</SideNavigation> : null}
                            </div>
                        </div>
                    )}
                </aside>
            </>
        );
    },
);

export const NavbarModern = ({ children }: NavbarProps) => {
    const [blurred, setBlurred] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setBlurred(window.scrollY > 0);
        };
        window.addEventListener('scroll', handleScroll);

        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        // intentionally kept hidden
        <NavbarContainer className={`${blurred ? 'shadow' : ''} hidden`}>
            <div className='w-full mt-1 flex items-center justify-between h-full px-4 sm:px-6 md:px-8 pe-2!'>
                <div className='flex items-center gap-4'></div>
                <div className='flex grow-0 shrink-0 items-center gap-3 order-last justify-end'>{children}</div>
            </div>
        </NavbarContainer>
    );
};
