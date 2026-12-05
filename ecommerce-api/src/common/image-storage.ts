import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, unlinkSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { diskStorage } from 'multer';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 20;

const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function mediaDirectory() {
  return resolve(process.env.MEDIA_DIR ?? join(process.cwd(), 'uploads'));
}

export function createImageStorage() {
  return diskStorage({
    destination: (_request, _file, callback) => {
      try {
        const directory = mediaDirectory();
        mkdirSync(directory, { recursive: true });
        callback(null, directory);
      } catch (error) {
        callback(error instanceof Error ? error : new Error('Could not create media directory'), '');
      }
    },
    filename: (_request, file, callback) => {
      callback(null, `${randomUUID()}${imageExtensions[file.mimetype] ?? '.bin'}`);
    },
  });
}

export function imageFileFilter(
  _request: Express.Request,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) {
  if (!imageExtensions[file.mimetype]) {
    callback(new BadRequestException('Image must be a PNG, JPEG, or WebP file'), false);
    return;
  }
  callback(null, true);
}

export function removeUploadedFile(path: string) {
  try {
    unlinkSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function validateImageFile(file: Express.Multer.File) {
  const bytes = readFileSync(file.path);
  const validSignature =
    (file.mimetype === 'image/png' &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (file.mimetype === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
    (file.mimetype === 'image/webp' &&
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP');
  if (!validSignature) {
    removeUploadedFile(file.path);
    throw new BadRequestException('Uploaded file content is not a valid image');
  }
}

export function removeStoredImage(url: string) {
  if (!url.startsWith('/uploads/')) return;
  const filename = url.slice('/uploads/'.length);
  if (!/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) {
    throw new ForbiddenException('Stored image path is invalid');
  }

  const directory = mediaDirectory();
  const path = resolve(directory, filename);
  const pathFromDirectory = relative(directory, path);
  if (!pathFromDirectory || pathFromDirectory.startsWith('..') || isAbsolute(pathFromDirectory)) {
    throw new ForbiddenException('Stored image path is invalid');
  }
  removeUploadedFile(path);
}
