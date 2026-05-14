import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../src/utils/AppError.js";
import { ErrorCodes } from "../src/utils/errorCodes.js";

const createMulterUploader = (folderName) => {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      // console.log(file);
      cb(null, `uploads/${folderName}`);
    },
    filename: (req, file, cb) => {
      // console.log(file);
      cb(null, uuidv4() + " - " + file.originalname);
    },
  });

  function fileFilter(req, file, cb) {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new AppError(ErrorCodes.INVALID_FILE_TYPE.message, ErrorCodes.INVALID_FILE_TYPE.code), false);
    }
  }

  const upload = multer({ 
    storage, 
    fileFilter,
    limits: { 
      fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880', 10)
    }
  });

  return upload;
};

//For Single upload
export const uploadSingleFile = (fieldName, folderName) => {
  return createMulterUploader(folderName).single(fieldName);
};

//Fir Multiple fields upload
export const uploadMultipleFiles = (arrayOfFields, folderName) => {
  return createMulterUploader(folderName).fields(arrayOfFields);
};
