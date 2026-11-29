import createHttpError from 'http-errors';
import { Session } from '../models/session.js';
import { User } from '../models/user.js';

export const authenticate = async (request, response, next) => {
  const { accessToken, sessionId } = request.cookies;
  if (!accessToken) {
    throw createHttpError(401, 'Missing access token');
  }

  if (!sessionId) {
    throw createHttpError(401, 'Missing session credentials');
  }
  const session = await Session.findOne({ accessToken, _id: sessionId });

  if (!session) {
    throw createHttpError(401, 'Session not found');
  }

  if (session.accessTokenValidUntil < new Date()) {
    throw createHttpError(401, 'Access token expired');
  }

  const user = await User.findById(session.userId);
  if (!user) {
    throw createHttpError(401);
  }
  request.user = user;

  next();
};
