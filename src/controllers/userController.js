import createHttpError from 'http-errors';
import { saveFileToCloudinary } from '../utils/saveFileToCloudinary.js';
import { User } from '../models/user.js';

export const updateUserAvatar = async (request, response) => {
  if (!request.file) {
    throw createHttpError(400, 'No file');
  }
  const result = await saveFileToCloudinary(
    request.file.buffer,
    request.user._id,
  );

  const updatedAvatar = await User.findOneAndUpdate(
    { _id: request.user._id },
    { avatar: result.secure_url },
    { returnDocument: 'after' },
  );

  response.status(200).json({ url: updatedAvatar.avatar });
};
