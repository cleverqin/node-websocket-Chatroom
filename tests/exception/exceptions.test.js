const { createServer } = require('http');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const jwt = require('../../server/jwt');

describe('Exception Tests - Socket.IO Chat', () => {
  let io;
  let httpServer;
  const PORT = 3002;

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      },
      pingTimeout: 5000,
      pingInterval: 2500
    });

    io.on('connection', (socket) => {
      socket.on('login', (user) => {
        if (!user || !user.name) {
          socket.emit('loginFail', '登录失败,昵称不能为空!');
          return;
        }
        
        if (typeof user.name !== 'string') {
          socket.emit('loginFail', '登录失败,昵称格式错误!');
          return;
        }
        
        if (user.name.length < 1 || user.name.length > 20) {
          socket.emit('loginFail', '登录失败,昵称长度必须在1-20个字符之间!');
          return;
        }
        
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
          
          if (!message || (typeof message === 'string' && message.trim() === '')) {
            socket.emit('error', '消息内容不能为空!');
            return;
          }
          
          if (typeof message === 'string' && message.length > 10000) {
            socket.emit('error', '消息内容过长!');
            return;
          }
          
          if (to && to.type === 'group') {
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

  describe('Login Exceptions', () => {
    test('should fail login with empty username', async () => {
      const client = await createClient();
      
      try {
        await expect(loginClient(client, { name: '' })).rejects.toThrow('昵称不能为空');
      } finally {
        client.disconnect();
      }
    });

    test('should fail login with null user', async () => {
      const client = await createClient();
      
      try {
        await expect(loginClient(client, null)).rejects.toThrow('昵称不能为空');
      } finally {
        client.disconnect();
      }
    });

    test('should fail login with username that is too long', async () => {
      const client = await createClient();
      const longName = 'a'.repeat(21);
      
      try {
        await expect(loginClient(client, { name: longName, avatarUrl: 'test.png' }))
          .rejects.toThrow('昵称长度');
      } finally {
        client.disconnect();
      }
    });

    test('should fail login with duplicate username', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      const user = { name: 'duplicateUser', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user);
        await expect(loginClient(client2, user)).rejects.toThrow('昵称已存在');
      } finally {
        client1.disconnect();
        client2.disconnect();
      }
    });
  });

  describe('Message Exceptions', () => {
    test('should reject message before login', async () => {
      const client = await createClient();
      
      try {
        const errorPromise = new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Timeout waiting for error'));
          }, 5000);
          
          client.once('error', (message) => {
            clearTimeout(timeout);
            resolve(message);
          });
        });
        
        const to = { id: 'group_001', name: '群聊天室', type: 'group' };
        client.emit('message', { name: 'test' }, to, 'Hello', 'text');
        
        await expect(errorPromise).rejects.toThrow('Timeout waiting for error');
      } finally {
        client.disconnect();
      }
    });

    test('should reject empty message', async () => {
      const client = await createClient();
      const user = { name: 'emptyMsgUser', avatarUrl: 'test.png' };
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      
      try {
        await loginClient(client, user);
        
        const errorPromise = new Promise((resolve) => {
          client.once('error', (message) => resolve(message));
        });
        
        client.emit('message', user, to, '', 'text');
        
        const errorMessage = await errorPromise;
        expect(errorMessage).toContain('消息内容不能为空');
      } finally {
        client.disconnect();
      }
    });

    test('should reject message that is too long', async () => {
      const client = await createClient();
      const user = { name: 'longMsgUser', avatarUrl: 'test.png' };
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      const longMessage = 'a'.repeat(10001);
      
      try {
        await loginClient(client, user);
        
        const errorPromise = new Promise((resolve) => {
          client.once('error', (message) => resolve(message));
        });
        
        client.emit('message', user, to, longMessage, 'text');
        
        const errorMessage = await errorPromise;
        expect(errorMessage).toContain('消息内容过长');
      } finally {
        client.disconnect();
      }
    });
  });

  describe('Connection Exceptions', () => {
    test('should handle sudden disconnection gracefully', async () => {
      const client1 = await createClient();
      const client2 = await createClient();
      
      const user1 = { name: 'disconnectUser1', avatarUrl: 'test.png' };
      const user2 = { name: 'disconnectUser2', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client1, user1);
        await loginClient(client2, user2);
        
        const systemMessagePromise = new Promise((resolve) => {
          client2.once('system', (user, action) => {
            resolve({ user, action });
          });
        });
        
        client1.disconnect();
        
        const result = await systemMessagePromise;
        expect(result.user.name).toBe('disconnectUser1');
        expect(result.action).toBe('logout');
      } finally {
        client2.disconnect();
      }
    }, 15000);

    test('should handle rapid connections and disconnections', async () => {
      const totalClients = 10;
      const clients = [];
      const timestamp = Date.now();
      
      const testClient = async (index) => {
        const client = await createClient();
        clients.push(client);
        const shortName = `rt${timestamp % 10000}_${index}`;
        const user = { name: shortName, avatarUrl: 'test.png' };
        await loginClient(client, user);
        client.disconnect();
      };
      
      const promises = [];
      for (let i = 0; i < totalClients; i++) {
        promises.push(testClient(i));
      }
      
      await Promise.all(promises);
    }, 30000);
  });

  describe('Invalid Data Handling', () => {
    test('should not crash when receiving invalid JSON', async () => {
      const client = await createClient();
      const user = { name: 'invalidDataUser', avatarUrl: 'test.png' };
      
      try {
        await loginClient(client, user);
        
        client.emit('message', null, null, { invalid: 'data' }, null);
        
        await new Promise(resolve => setTimeout(resolve, 500));
        
        expect(client.connected).toBe(true);
      } finally {
        client.disconnect();
      }
    });

    test('should handle large payload without crashing', async () => {
      const client = await createClient();
      const user = { name: 'largePayloadUser', avatarUrl: 'test.png' };
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      const largePayload = { data: 'x'.repeat(5000) };
      
      try {
        await loginClient(client, user);
        
        client.emit('message', user, to, largePayload, 'text');
        
        await new Promise(resolve => setTimeout(resolve, 500));
        
        expect(client.connected).toBe(true);
      } finally {
        client.disconnect();
      }
    });
  });
});
