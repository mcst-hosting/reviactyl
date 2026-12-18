import FlashMessageRender from '@/components/FlashMessageRender';
import NotificationCenter from '@/reviactyl/components/NotificationCenter';
import React from 'react';
import { NavbarModern, SidebarModern } from '@/reviactyl/components/layouts/SidebarModern';

type Props = React.ComponentProps<typeof SidebarModern>;

export const Sidebar: React.FC<Props> = ({ ...props }) => {
    return (
        <>
            <FlashMessageRender byKey='logout' className='fixed bottom-4 right-4 z-50 max-w-sm' />
                <SidebarModern {...props} footer={<NotificationCenter />}>
                    {props.children}
                </SidebarModern>
        </>
    );
};

export const Navbar = ({ children }: { children: React.ReactNode }) => {
    return (
        <>
                <NavbarModern>{children}</NavbarModern>
        </>
    );
};
