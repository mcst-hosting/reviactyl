import React from 'react';
import Icon from '@/reviactyl/elements/Icon';
import { IconType } from 'react-icons';
import classNames from 'classnames';
import styles from './style.module.css';
import CopyOnClick from '@/reviactyl/elements/CopyOnClick';

interface StatBlockProps {
    title: string;
    copyOnClick?: string;
    color?: string | undefined;
    icon: IconType;
    children: React.ReactNode;
    className?: string;
}

export default ({ title, copyOnClick, icon, color, className, children }: StatBlockProps) => {
    return (
        <CopyOnClick text={copyOnClick}>
            <div className={classNames(styles.stat_block, 'bg-gray-900/50', className)}>
                <div className={classNames(styles.status_bar, color || 'bg-secondary')} />
                <div className={classNames(styles.icon, color || 'bg-primary-500/10')}>
                    <Icon
                        icon={icon}
                        className={classNames({
                            'text-accent': !color || color === 'bg-primary-500/10',
                            'text-on-danger': color === 'bg-danger',
                            'text-gray-10': color && color !== 'bg-gray-700' && color !== 'bg-danger',
                        })}
                    />
                </div>
                <div className={'flex flex-col justify-center min-w-0 w-full'}>
                    <p className={'font-header leading-tight text-xs md:text-sm text-gray-200 truncate'}>{title}</p>
                    <div className={'min-h-7 w-full wrap-anywhere font-semibold text-gray-50 text-xl'}>
                        <bdi dir='ltr'>{children}</bdi>
                    </div>
                </div>
            </div>
        </CopyOnClick>
    );
};
