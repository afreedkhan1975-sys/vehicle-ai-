const { main: runCoreSuite } = require('./coreTestSuite');
const { main: runSeleniumSuite } = require('./selenium/seleniumE2E');
const { runBaselineLoadTest } = require('./load/baselineLoadTest');
const { generateExcelReport } = require('./reports/generateExcelReport');

async function runAll() {
  console.log('==================================================================');
  console.log('AEROTWIN AI — FULL ENTERPRISE QA & DEPLOYABLE VERIFICATION SUITE');
  console.log('==================================================================\n');

  await runCoreSuite();
  await runSeleniumSuite();
  await runBaselineLoadTest();
  const report = await generateExcelReport();

  console.log('\n==================================================================');
  console.log('FINAL DEPLOYABLE VERIFICATION SUMMARY');
  console.log(`Executed Live Cases : ${report.executedTotal} (Passed: ${report.executedPassed}, Failed: ${report.executedFailed}, Pass Rate: ${report.passRate}%)`);
  console.log(`Deployable Status   : ${report.deployable ? 'DEPLOYABLE (READY FOR RELEASE)' : 'ACTION REQUIRED'}`);
  console.log(`Excel Report Path   : ${report.outPath}`);
  console.log('==================================================================');

  if (report.executedFailed > 0) {
    process.exitCode = 1;
  }
}

runAll().catch((err) => {
  console.error('QA Runner failed:', err);
  process.exit(1);
});
