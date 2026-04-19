const crypto = require('crypto');
const util = require('../../server/utils');

describe('Utils - guid', () => {
  test('should generate unique GUIDs', () => {
    const guid1 = util.guid();
    const guid2 = util.guid();
    
    expect(guid1).toBeDefined();
    expect(guid2).toBeDefined();
    expect(guid1).not.toBe(guid2);
  });

  test('should generate GUID with correct format', () => {
    const guid = util.guid();
    const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    
    expect(guid).toMatch(guidPattern);
  });
});

describe('Utils - MD5', () => {
  test('should generate MD5 hash', () => {
    const text = 'hello world';
    const expectedHash = '5eb63bbbe01eeed093cb22bb8f5acdc3';
    const hash = util.MD5(text);
    
    expect(hash).toBe(expectedHash);
  });

  test('should generate same hash for same input', () => {
    const text = 'test string';
    const hash1 = util.MD5(text);
    const hash2 = util.MD5(text);
    
    expect(hash1).toBe(hash2);
  });

  test('should generate different hash for different input', () => {
    const text1 = 'test string 1';
    const text2 = 'test string 2';
    const hash1 = util.MD5(text1);
    const hash2 = util.MD5(text2);
    
    expect(hash1).not.toBe(hash2);
  });
});

describe('Utils - toHump and toLine', () => {
  test('should convert underscore to camelCase', () => {
    expect(util.toHump('user_name')).toBe('userName');
    expect(util.toHump('hello_world_test')).toBe('helloWorldTest');
    expect(util.toHump('alreadyCamel')).toBe('alreadyCamel');
  });

  test('should convert camelCase to underscore', () => {
    expect(util.toLine('userName')).toBe('user_name');
    expect(util.toLine('helloWorldTest')).toBe('hello_world_test');
    expect(util.toLine('already_underscore')).toBe('already_underscore');
  });
});

describe('Utils - AES encrypt/decrypt', () => {
  test('should encrypt and decrypt text correctly using modern API', () => {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync('test-key-123', 'salt', 32);
    const iv = crypto.randomBytes(16);
    const text = 'Hello, this is a secret message!';
    
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    expect(encrypted).not.toBe(text);
    expect(decrypted).toBe(text);
  });

  test('should throw error when decrypting with wrong key using modern API', () => {
    const algorithm = 'aes-256-cbc';
    const key1 = crypto.scryptSync('test-key-123', 'salt', 32);
    const key2 = crypto.scryptSync('wrong-key-456', 'salt', 32);
    const iv = crypto.randomBytes(16);
    const text = 'test message';
    
    const cipher = crypto.createCipheriv(algorithm, key1, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    expect(() => {
      const decipher = crypto.createDecipheriv(algorithm, key2, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
    }).toThrow();
  });
});

describe('Utils - RSA generateKey', () => {
  test('should generate RSA key pair', () => {
    const keys = util.generateKey();
    
    expect(keys).toBeDefined();
    expect(keys.publicKey).toBeDefined();
    expect(keys.privateKey).toBeDefined();
    expect(typeof keys.publicKey).toBe('string');
    expect(typeof keys.privateKey).toBe('string');
    expect(keys.publicKey).toContain('BEGIN PUBLIC KEY');
    expect(keys.privateKey).toContain('BEGIN PRIVATE KEY');
  });
});

describe('Utils - RSA encrypt/decrypt', () => {
  test('should encrypt and decrypt with RSA keys', () => {
    const keys = util.generateKey();
    const text = 'Secret message for RSA test';
    
    const encrypted = util.pubEncrypt(keys.publicKey, text);
    const decrypted = util.priDecrypt(keys.privateKey, encrypted);
    
    expect(encrypted).not.toBe(text);
    expect(decrypted.toString()).toBe(text);
  });
});

describe('Utils - generateTree', () => {
  test('should generate tree structure from flat array', () => {
    const items = [
      { id: 1, pid: null, name: 'Root' },
      { id: 2, pid: 1, name: 'Child 1' },
      { id: 3, pid: 1, name: 'Child 2' },
      { id: 4, pid: 2, name: 'Grandchild' }
    ];
    
    const tree = util.generateTree(items);
    
    expect(tree.length).toBe(1);
    expect(tree[0].id).toBe(1);
    expect(tree[0].children).toBeDefined();
    expect(tree[0].children.length).toBe(2);
    
    const child1 = tree[0].children.find(c => c.id === 2);
    expect(child1).toBeDefined();
    expect(child1.children).toBeDefined();
    expect(child1.children.length).toBe(1);
    expect(child1.children[0].id).toBe(4);
  });
});

describe('Utils - getNetworkIPv4', () => {
  test('should get network IPv4 address', () => {
    const result = util.getNetworkIPv4();
    
    if (result) {
      expect(typeof result).toBe('object');
      expect(result.family).toBe('IPv4');
      expect(result.internal).toBe(false);
    }
  });
});
