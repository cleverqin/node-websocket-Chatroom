const { createServer } = require('http');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const jwt = require('../../server/jwt');

describe('Performance Tests - Socket.IO Chat', () => {
  let io;
  let httpServer;
  const PORT = 3003;

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      },
      maxHttpBufferSize: 1e6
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

  describe('Concurrent User Connections', () => {
    test('should handle 20 concurrent users', async () => {
      const userCount = 20;
      const clients = [];
      const loginPromises = [];
      
      const startTime = Date.now();
      
      for (let i = 0; i < userCount; i++) {
        const client = await createClient();
        clients.push(client);
        
        const user = { 
          name: `perfUser${Date.now()}_${i}`, 
          avatarUrl: `avatar${i}.png` 
        };
        loginPromises.push(loginClient(client, user));
      }
      
      const results = await Promise.all(loginPromises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      expect(results.length).toBe(userCount);
      expect(duration).toBeLessThan(10000);
      
      clients.forEach(c => c.disconnect());
    }, 30000);

    test('should handle 50 concurrent users', async () => {
      const userCount = 50;
      const clients = [];
      const loginPromises = [];
      
      const startTime = Date.now();
      
      for (let i = 0; i < userCount; i++) {
        const client = await createClient();
        clients.push(client);
        
        const user = { 
          name: `perfUser50_${Date.now()}_${i}`, 
          avatarUrl: `avatar${i}.png` 
        };
        loginPromises.push(loginClient(client, user));
      }
      
      const results = await Promise.all(loginPromises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      expect(results.length).toBe(userCount);
      expect(duration).toBeLessThan(20000);
      
      clients.forEach(c => c.disconnect());
    }, 60000);
  });

  describe('Message Throughput', () => {
    test('should handle rapid message sending', async () => {
      const sender = await createClient();
      const receiver1 = await createClient();
      const receiver2 = await createClient();
      
      const user1 = { name: 'senderPerf', avatarUrl: 'test.png' };
      const user2 = { name: 'receiverPerf1', avatarUrl: 'test.png' };
      const user3 = { name: 'receiverPerf2', avatarUrl: 'test.png' };
      
      await loginClient(sender, user1);
      await loginClient(receiver1, user2);
      await loginClient(receiver2, user3);
      
      const messageCount = 50;
      let receivedMessages = 0;
      
      const messagePromise = new Promise((resolve) => {
        const checkReceived = () => {
          if (receivedMessages >= messageCount * 2) {
            resolve();
          }
        };
        
        receiver1.on('message', () => {
          receivedMessages++;
          checkReceived();
        });
        
        receiver2.on('message', () => {
          receivedMessages++;
          checkReceived();
        });
      });
      
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      const startTime = Date.now();
      
      for (let i = 0; i < messageCount; i++) {
        sender.emit('message', user1, to, `Message ${i}`, 'text');
      }
      
      await messagePromise;
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      expect(receivedMessages).toBe(messageCount * 2);
      expect(duration).toBeLessThan(5000);
      
      sender.disconnect();
      receiver1.disconnect();
      receiver2.disconnect();
    }, 20000);

    test('should not lose messages under load', async () => {
      const clients = [];
      const totalMessages = 100;
      const expectedMessages = totalMessages * 4;
      let receivedMessages = 0;
      
      const clientNames = ['loadTester1', 'loadTester2', 'loadTester3', 'loadTester4', 'loadTester5'];
      const clientUsers = [];
      
      for (let i = 0; i < clientNames.length; i++) {
        const client = await createClient();
        clients.push(client);
        const user = { name: `${clientNames[i]}_${Date.now()}`, avatarUrl: 'test.png' };
        clientUsers.push(user);
        await loginClient(client, user);
      }
      
      const messagePromise = new Promise((resolve) => {
        const checkReceived = () => {
          if (receivedMessages >= expectedMessages) {
            resolve();
          }
        };
        
        for (let i = 1; i < clients.length; i++) {
          clients[i].on('message', () => {
            receivedMessages++;
            checkReceived();
          });
        }
      });
      
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      const sender = clients[0];
      const senderUser = clientUsers[0];
      
      const startTime = Date.now();
      
      for (let i = 0; i < totalMessages; i++) {
        sender.emit('message', senderUser, to, `Load test message ${i}`, 'text');
      }
      
      await messagePromise;
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      expect(receivedMessages).toBe(expectedMessages);
      expect(duration).toBeLessThan(10000);
      
      clients.forEach(c => c.disconnect());
    }, 30000);
  });

  describe('Response Time', () => {
    test('should have fast login response', async () => {
      const responseTimes = [];
      const testCount = 10;
      
      for (let i = 0; i < testCount; i++) {
        const client = await createClient();
        const user = { 
          name: `responseTest${Date.now()}_${i}`, 
          avatarUrl: 'test.png' 
        };
        
        const startTime = Date.now();
        await loginClient(client, user);
        const endTime = Date.now();
        
        responseTimes.push(endTime - startTime);
        client.disconnect();
      }
      
      const avgTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const maxTime = Math.max(...responseTimes);
      
      expect(avgTime).toBeLessThan(1000);
      expect(maxTime).toBeLessThan(3000);
    }, 30000);

    test('should have fast message delivery', async () => {
      const sender = await createClient();
      const receiver = await createClient();
      
      const senderUser = { name: 'speedSender', avatarUrl: 'test.png' };
      const receiverUser = { name: 'speedReceiver', avatarUrl: 'test.png' };
      
      await loginClient(sender, senderUser);
      await loginClient(receiver, receiverUser);
      
      const to = { id: 'group_001', name: '群聊天室', type: 'group' };
      const testCount = 20;
      const deliveryTimes = [];
      
      const messagePromise = new Promise((resolve) => {
        let testsCompleted = 0;
        
        receiver.on('message', (from, to, message, type) => {
          const endTime = Date.now();
          const sendTime = parseInt(message.split('_')[1]);
          deliveryTimes.push(endTime - sendTime);
          testsCompleted++;
          
          if (testsCompleted === testCount) {
            resolve();
          }
        });
      });
      
      for (let i = 0; i < testCount; i++) {
        const sendTime = Date.now();
        sender.emit('message', senderUser, to, `speedTest_${sendTime}`, 'text');
      }
      
      await messagePromise;
      
      const avgTime = deliveryTimes.reduce((a, b) => a + b, 0) / deliveryTimes.length;
      const maxTime = Math.max(...deliveryTimes);
      
      expect(avgTime).toBeLessThan(500);
      expect(maxTime).toBeLessThan(2000);
      
      sender.disconnect();
      receiver.disconnect();
    }, 20000);
  });
});
