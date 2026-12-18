import React from 'react';
import classNames from 'classnames';

interface Props extends React.HTMLAttributes<HTMLDivElement> {
    shell?: boolean;
}

export const RouterContainer = ({ className, shell = false, ...props }: Props) => (
    <div
        className={classNames(
            'bg-gray-950 wallpaper:bg-transparent',
            shell
                ? 'h-dvh overflow-hidden pt-(--subuser-preview-offset,0px)'
                : 'h-full min-h-screen',
            className,
        )}
        {...props}
    />
);
