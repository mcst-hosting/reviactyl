import axios from 'axios';
import { useRef, useState } from 'react';
import { FaImage } from 'react-icons/fa6';
import { httpErrorToHuman } from '@/api/http';
import getFileUploadUrl from '@/api/server/files/getFileUploadUrl';
import { Button } from '@/reviactyl/components/button';
import { ServerContext } from '@/state/server';
import { useFlashKey } from '@/plugins/useFlash';
import useFileManagerSwr from '@/plugins/useFileManagerSwr';

export default function IconChangerButton() {
    const input = useRef<HTMLInputElement>(null);
    const [isLoading, setIsLoading] = useState(false);
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const { mutate } = useFileManagerSwr();
    const { addError, clearAndAddHttpError } = useFlashKey('files');

    const submit = async (file?: File) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            addError('Choose an image file.', 'Invalid file');
            return;
        }

        setIsLoading(true);
        try {
            const image = new Image();
            const source = URL.createObjectURL(file);
            try {
                await new Promise<void>((resolve, reject) => {
                    image.onload = () => resolve();
                    image.onerror = () => reject(new Error('The selected image could not be read.'));
                    image.src = source;
                });
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 64;
                const context = canvas.getContext('2d');
                if (!context) throw new Error('Image processing is unavailable in this browser.');
                const scale = Math.min(64 / image.width, 64 / image.height);
                const width = image.width * scale;
                const height = image.height * scale;
                context.drawImage(image, (64 - width) / 2, (64 - height) / 2, width, height);
                const blob = await new Promise<Blob>((resolve, reject) =>
                    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('Could not encode the image.'))), 'image/png'),
                );
                const uploadUrl = await getFileUploadUrl(uuid);
                await axios.post(uploadUrl, { files: new File([blob], 'server-icon.png', { type: 'image/png' }) }, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    params: { directory: '/' },
                });
                await mutate();
            } finally {
                URL.revokeObjectURL(source);
            }
        } catch (error) {
            clearAndAddHttpError(httpErrorToHuman(error));
        } finally {
            setIsLoading(false);
            if (input.current) input.current.value = '';
        }
    };

    return (
        <>
            <input
                ref={input}
                type='file'
                accept='image/*'
                className='hidden'
                onChange={(event) => void submit(event.currentTarget.files?.[0])}
            />
            <Button.Text
                type='button'
                disabled={isLoading}
                onClick={() => input.current?.click()}
                title='Upload a server icon (64×64 PNG)'
            >
                <FaImage className='h-5 w-5' />
                <span className='sr-only'>Set server icon</span>
            </Button.Text>
        </>
    );
}
