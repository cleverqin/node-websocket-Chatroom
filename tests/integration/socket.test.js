const { createServer } = require('http');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const jwt = require('../../server/jwt');

describe('Integration Tests - Socket.IO Chat', () => {
  let io;
  let httpServer;
  const PORT = 3001;

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });

    io.on('connection', (socket) => {
      socket.on('login', (user) => {
        const sockets = io.sockets.sockets;
        let nameExists = false;
        
        sockets.forEach((s) => {
          if (s.user && s.user.name === user.name) {
            nameExists = true;
          }
        });
        
        if (nameExists) {
          socket.emit('loginFail', '登录失败,昵称已存在!');
          return;
        }
        
        user.id = socket.id;
        user.time = new Date().getTime();
        user.type = 'user';
        socket.user = user;
        
        socket.broadcast.emit('system', user, 'join');
        socket.emit('loginSuccess', { user, token: jwt.token(user) }, [
          { id: 'group_001', name: '群聊天室', type: 'group' }
        ]);
        
        socket.on('message', (from, to, message, type) => {
          if (!socket.user) {
            socket.emit('error', '请先登录!');
            return;
          }
          
          if (to.type === 'group') {
            socket.broadcast.emit('message', socket.user, to, message, type);
          }
        });
        
        socket.on('disconnect', () => {
          if (socket.user) {
            socket.broadcast.emit('system', socket.user, 'logout');
          }
        });
      });
    });

    httpServer.listen(PORT, done);
  });

  afterAll((done) => {
    if (io) {
      io.close();
    }
    if (httpServer) {
      httpServer.close(done);
    } else {
      done();
    }
  });

  const createClient = () => {
    return new Promise((resolve) => {
      const client = Client(`http://localhost:${PORT}`, {
        transports: ['websocket'],
        reconnection: false
      });
      client.on('connect', () => resolve(client));
    });
  };

  const loginClient = (client, user) => {
    return new Promise((resolve, reject) => {
      client.once('loginSuccess', (data, users) => {
        resolve({ data, users });
      });
      client.once('loginFail', (message) => {
        reject(new Error(message));
      });
      client.emit('login', user);
    });
  };

  describe('User Login', () => {
    test('should login successfully with unique username', async () => {
      const client = await createClient();
      const user = { name: 'testUser1', avatarUrl: 'test.png' };
      
      try {
        const result = await loginClient(client, user);
        expect(result.data).toBeDefined();
        expect(result.data.user.name).toBe('testUser1');
        expect(result.data.token).toBeDefined();
        expect(result.users).toBeInstanceOf(Array);
      } finally {
        client.disconnect();
      }
    });

    test('should fail login with duplicate username', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      const user = { name: 'testUser2', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user);
        
        await expect(loginClient(client2, user)).rejects.toThrow('昵称已存在');
      } finally {
        client1.disconnect();
        client2.disconnect();
      }
    });
  });

  describe('Message Broadcasting', () => {
    test('should broadcast message to all clients in group', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      
      const user1 = { name: 'senderUser', avatarUrl: 'test.png' };
      const user2 = { name: 'receiverUser', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user1);
        await loginClient(client2, user2);
        
        const messageContent = 'Hello, this is a test message!';
        const to = { id: 'group_001', name: '群聊天室', type: 'group' };
        
        const messagePromise = new Promise((resolve) => {
          client2.once('message', (sender, recipient, message, type) => {
            resolve({ sender, recipient, message, type });
          });
        });
        
        client1.emit('message', user1, to, messageContent, 'text');
        
        const result = await messagePromise;
        
        expect(result.sender.name).toBe('senderUser');
        expect(result.recipient.id).toBe('group_001');
        expect(result.message).toBe(messageContent);
        expect(result.type).toBe('text');
      } finally {
        client1.disconnect();
        client2.disconnect();
      }
    });
  });

  describe('System Messages (Join/Leave)', () => {
    test('should broadcast system message when user joins', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      
      const user1 = { name: 'existingUser', avatarUrl: 'test.png' };
      const user2 = { name: 'newUser', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user1);
        
        const systemMessagePromise = new Promise((resolve) => {
          client1.once('system', (user, action) => {
            resolve({ user, action });
          });
        });
        
        await loginClient(client2, user2);
        
        const result = await systemMessagePromise;
        
        expect(result.user.name).toBe('newUser');
        expect(result.action).toBe('join');
      } finally {
        client1.disconnect();
        client2.disconnect();
      }
    });

    test('should broadcast system message when user leaves', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      
      const user1 = { name: 'observerUser', avatarUrl: 'test.png' };
      const user2 = { name: 'leavingUser', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user1);
        await loginClient(client2, user2);
        
        const systemMessagePromise = new Promise((resolve) => {
          client1.once('system', (user, action) => {
            resolve({ user, action });
          });
        });
        
        client2.disconnect();
        
        const result = await systemMessagePromise;
        
        expect(result.user.name).toBe('leavingUser');
        expect(result.action).toBe('logout');
      } finally {
        client1.disconnect();
      }
    }, 10000);
  });

  describe('Multiple Clients', () => {
    test('should handle multiple concurrent clients', async () => {
      const clientCount = 5;
      const clients = [];
      const loginPromises = [];
      
      for (let i = 0; i < clientCount; i++) {
        const client = await createClient();
        clients.push(client);
        
        const user = { name: `multiUser${Date.now()}_${i}`, avatarUrl: 'test.png' };
        loginPromises.push(loginClient(client, user));
      }
      
      try {
        const results = await Promise.all(loginPromises);
        
        expect(results.length).toBe(clientCount);
        
        results.forEach(result => {
          expect(result.data.user.name).toBeDefined();
          expect(result.data.token).toBeDefined();
        });
      } finally {
        clients.forEach(c => c.disconnect());
      }
    }, 15000);
  });
});
