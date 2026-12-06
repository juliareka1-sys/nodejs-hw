import { User } from '../models/user.js';
import { createSession, setSessionCookies } from '../services/auth.js';
import bcrypt from 'bcrypt';
import createHttpError from 'http-errors';
import { Session } from '../models/session.js';
import { sendEmail } from '../utils/sendMail.js';
import jwt from 'jsonwebtoken';
import handlebars from 'handlebars';
import path from 'node:path';
import fs from 'node:fs/promises';

export const registerUser = async (request, response) => {
  const { email, password } = request.body;
  const isInUse = await User.findOne({ email });
  if (isInUse) {
    throw createHttpError(400, 'Email in use');
  }

  const hashedPass = await bcrypt.hash(password, 10);

  const newUser = await User.create({
    email,
    password: hashedPass,
  });

  const createdSession = await createSession(newUser._id);
  setSessionCookies(response, createdSession);
  response.status(201).json(newUser);
};

export const loginUser = async (request, response) => {
  const { email, password } = request.body;

  const checkedUser = await User.findOne({ email });

  if (!checkedUser) {
    throw createHttpError(401, 'Invalid credentials');
  }

  const checkPass = await bcrypt.compare(password, checkedUser.password);
  if (!checkPass) {
    throw createHttpError(401, 'Invalid credentials');
  }

  await Session.deleteOne({ userId: checkedUser._id });

  const createdNewSession = await createSession(checkedUser._id);

  setSessionCookies(response, createdNewSession);

  response.status(200).json(checkedUser);
};

export const refreshUserSession = async (request, response) => {
  const { sessionId, refreshToken } = request.cookies;
  const checkedSession = await Session.findOne({
    _id: sessionId,
    refreshToken,
  });
  if (!checkedSession) {
    throw createHttpError(401, 'Session not found');
  }

  if (checkedSession.refreshTokenValidUntil < new Date()) {
    await checkedSession.deleteOne();
    response.clearCookie('sessionId');
    response.clearCookie('accessToken');
    response.clearCookie('refreshToken');
    throw createHttpError(401, 'Session token expired');
  }

  await checkedSession.deleteOne();

  const refreshedSession = await createSession(checkedSession.userId);

  setSessionCookies(response, refreshedSession);

  response.status(200).json({
    message: 'Session refreshed',
  });
};

export const logoutUser = async (request, response) => {
  const { sessionId } = request.cookies;
  if (sessionId) {
    await Session.deleteOne({ _id: sessionId });
  }

  response.clearCookie('sessionId');
  response.clearCookie('accessToken');
  response.clearCookie('refreshToken');
  response.status(204).send();
};

export const requestResetEmail = async (request, response) => {
  const { email } = request.body;

  const userCheck = await User.findOne({ email });

  if (!userCheck) {
    return response
      .status(200)
      .json({ message: 'Password reset email sent successfully' });
  }

  const resetToken = jwt.sign(
    { sub: userCheck._id, email: email },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  const frontendLink = `${process.env.FRONTEND_DOMAIN}/reset-password?token=${resetToken}`;

  const templatePath = path.resolve('src/templates/reset-password-email.html');
  const templateSource = await fs.readFile(templatePath, 'utf-8');
  const template = handlebars.compile(templateSource);

  const html = template({
    name: userCheck.username,
    link: frontendLink,
  });

  try {
    await sendEmail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: 'Reset email',
      html,
    });
  } catch {
    throw createHttpError(
      500,
      'Failed to send the email, please try again later.',
    );
  }

  response
    .status(200)
    .json({ message: 'Password reset email sent successfully' });
};

export const resetPassword = async (request, response) => {
  const { token, password } = request.body;

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw createHttpError(401, 'Invalid or expired token');
  }

  const userCheck = await User.findOne({
    _id: payload.sub,
    email: payload.email,
  });

  if (!userCheck) {
    throw createHttpError(404, 'User not found');
  }
  const hashNewPass = await bcrypt.hash(password, 10);

  await User.findOneAndUpdate(
    { _id: userCheck._id },
    { password: hashNewPass },
  );

  await Session.deleteMany({ userId: userCheck._id });

  response.status(200).json({ message: 'Password reset successfully' });
};
