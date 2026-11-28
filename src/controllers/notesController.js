import { Note } from '../models/note.js';
import createHttpError from 'http-errors';

export const getAllNotes = async (request, response) => {
  const { page = 1, perPage = 10, tag, search } = request.query;
  const skip = (page - 1) * perPage;

  const notesQuery = Note.find({ userId: request.user._id });
  if (tag) {
    notesQuery.where('tag').equals(tag);
  }

  if (search) {
    notesQuery.where({
      $or: [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
      ],
    });
  }
  const [totalNotes, notes] = await Promise.all([
    notesQuery.clone().countDocuments(),
    notesQuery.skip(skip).limit(perPage),
  ]);

  const totalPages = Math.ceil(totalNotes / perPage);

  response.status(200).json({
    page,
    perPage,
    totalNotes,
    totalPages,
    notes,
  });
};

export const getNoteById = async (request, response) => {
  const selectedNote = await Note.findOne({
    _id: request.params.noteId,
    userId: request.user._id,
  });
  if (!selectedNote) {
    throw createHttpError(404, 'Note not found');
  }
  response.status(200).json(selectedNote);
};

export const createNote = async (request, response) => {
  const note = await Note.create({
    ...request.body,
    userId: request.user._id,
  });
  response.status(201).json(note);
};

export const deleteNote = async (request, response) => {
  const deletedNote = await Note.findOneAndDelete({
    _id: request.params.noteId,
    userId: request.user._id,
  });
  if (!deletedNote) {
    throw createHttpError(404, 'Note not found');
  }

  response.status(200).json(deletedNote);
};

export const updateNote = async (request, response) => {
  const editedNote = await Note.findOneAndUpdate(
    {
      _id: request.params.noteId,
      userId: request.user._id,
    },
    request.body,
    { returnDocument: 'after' },
  );

  if (!editedNote) {
    throw createHttpError(404, 'Note not found');
  }
  response.status(200).json(editedNote);
};
