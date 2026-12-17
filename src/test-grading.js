import {
  getGradeFromMark,
  calculateSGPA,
  calculateWhatIfFinal
} from './services/wolloGradingService.js';

console.log('--- 1. Testing Wollo University Grade Scale ---');
console.log('92% ->', getGradeFromMark(92));
console.log('82% ->', getGradeFromMark(82));
console.log('73% ->', getGradeFromMark(73));
console.log('55% ->', getGradeFromMark(55));
console.log('38% ->', getGradeFromMark(38));

console.log('\n--- 2. Testing SGPA Calculation (ECTS Weighted) ---');
const sampleCourses = [
  { courseName: 'Data Structures & Algorithms', ects: 5, mark: 85 }, // A (4.0 * 5 = 20)
  { courseName: 'Database Systems', ects: 5, mark: 72 },             // B (3.0 * 5 = 15)
  { courseName: 'Computer Networks', ects: 5, mark: 63 },            // C+ (2.5 * 5 = 12.5)
  { courseName: 'Engineering Mathematics', ects: 4, mark: 81 }      // A- (3.75 * 4 = 15)
];
const gpaResult = calculateSGPA(sampleCourses);
console.log('SGPA Result:', gpaResult);

console.log('\n--- 3. Testing "What If" Final Exam Calculator ---');
// Continuous assessment = 34 / 50 earned, Final exam is 50%
const whatIfResult = calculateWhatIfFinal(34, 50, 50);
console.log('What-If Predictions (Current: 34/50):');
whatIfResult.predictions.forEach(p => {
  console.log(`  Target ${p.targetGrade} (${p.minTotalNeeded}%): ${p.message} [${p.status}]`);
});
