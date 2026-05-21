import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../src/utils/AppError.js';
import { ErrorCodes } from '../src/utils/errorCodes.js';

const createMulterUploader = (folderName: string): multer.Multer => {
  const storage = multer.diskStorage({
    destination: (_req: Express.Request, _file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
      cb(null, `uploads/${folderName}`);
    },
    filename: (_req: Express.Request, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
      cb(null, uuidv4() + ' - ' + file.originalname);
    },
  });

  const fileFilter: multer.Options['fileFilter'] = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new AppError(ErrorCodes.INVALID_FILE_TYPE.message, ErrorCodes.INVALID_FILE_TYPE.code) as any, false);
    }
  };

  const upload = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880', 10),
    },
  });

  return upload;
};

// For Single upload
export const uploadSingleFile = (fieldName: string, folderName: string) => {
  return createMulterUploader(folderName).single(fieldName);
};

// For Multiple fields upload
export const uploadMultipleFiles = (arrayOfFields: multer.Field[], folderName: string) => {
  return createMulterUploader(folderName).fields(arrayOfFields);
};
