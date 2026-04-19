const { spawn } = require('child_process');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      ...options
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command exited with code ${code}`));
      }
    });

    proc.on('error', reject);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const testType = args[0] || 'all';

  log('\n========================================', 'cyan');
  log('  Node WebSocket Chatroom 测试套件', 'cyan');
  log('========================================\n', 'cyan');

  try {
    log('📦 检查测试依赖...', 'blue');
    await runCommand('npm', ['install', '--silent']);
    log('✅ 依赖检查完成\n', 'green');

    switch (testType) {
      case 'unit':
        await runUnitTests();
        break;
      case 'integration':
        await runIntegrationTests();
        break;
      case 'exception':
        await runExceptionTests();
        break;
      case 'performance':
        await runPerformanceTests();
        break;
      case 'coverage':
        await runCoverageTests();
        break;
      case 'all':
      default:
        await runAllTests();
        break;
    }

    log('\n🎉 所有测试执行完成！', 'green');

  } catch (error) {
    log(`\n❌ 测试执行失败: ${error.message}`, 'red');
    process.exit(1);
  }
}

async function runUnitTests() {
  log('\n🧪 运行单元测试...', 'blue');
  log('----------------------------------------', 'blue');
  
  await runCommand('npm', ['run', 'test:unit']);
  
  log('✅ 单元测试完成\n', 'green');
}

async function runIntegrationTests() {
  log('\n🔗 运行集成测试...', 'blue');
  log('----------------------------------------', 'blue');
  
  await runCommand('npm', ['run', 'test:integration']);
  
  log('✅ 集成测试完成\n', 'green');
}

async function runExceptionTests() {
  log('\n⚠️  运行异常测试...', 'yellow');
  log('----------------------------------------', 'yellow');
  
  await runCommand('npm', ['run', 'test:exception']);
  
  log('✅ 异常测试完成\n', 'green');
}

async function runPerformanceTests() {
  log('\n⚡ 运行压力测试...', 'yellow');
  log('----------------------------------------', 'yellow');
  log('⚠️  压力测试可能需要较长时间，请耐心等待...', 'yellow');
  log('----------------------------------------\n', 'yellow');
  
  await runCommand('npm', ['run', 'test:performance']);
  
  log('✅ 压力测试完成\n', 'green');
}

async function runCoverageTests() {
  log('\n📊 运行覆盖率测试...', 'blue');
  log('----------------------------------------', 'blue');
  
  await runCommand('npm', ['run', 'test:coverage']);
  
  log('✅ 覆盖率测试完成\n', 'green');
}

async function runAllTests() {
  log('\n🚀 运行完整测试套件...', 'blue');
  log('----------------------------------------\n', 'blue');

  log('📋 测试计划:', 'blue');
  log('  1. 单元测试', 'blue');
  log('  2. 集成测试', 'blue');
  log('  3. 异常测试', 'blue');
  log('  4. 压力测试 (可选)\n', 'blue');

  await runUnitTests();
  await runIntegrationTests();
  await runExceptionTests();

  log('\n📌 基础测试已完成', 'green');
  log('💡 如需运行压力测试，请执行: npm run test:performance', 'yellow');
}

main();
