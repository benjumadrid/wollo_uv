import { Server } from 'socket.io';

let io = null;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: '*' }
  });

  io.on('connection', (socket) => {
    socket.on('disconnect', () => {});
  });

  return io;
};

export const emitLiveUpdate = (eventName, payload = {}) => {
  if (io) {
    io.emit(eventName, payload);
  }
};
