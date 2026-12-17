/**
 * Wollo University / Ethiopian Higher Education Harmonized Modular Grading Service
 */

export const WOLLO_GRADE_SCALE = [
  { min: 90, max: 100, letter: 'A+', points: 4.0, description: 'Excellent' },
  { min: 85, max: 89.99, letter: 'A', points: 4.0, description: 'Excellent' },
  { min: 80, max: 84.99, letter: 'A-', points: 3.75, description: 'Very Good' },
  { min: 75, max: 79.99, letter: 'B+', points: 3.5, description: 'Very Good' },
  { min: 70, max: 74.99, letter: 'B', points: 3.0, description: 'Good' },
  { min: 65, max: 69.99, letter: 'B-', points: 2.75, description: 'Good' },
  { min: 60, max: 64.99, letter: 'C+', points: 2.5, description: 'Satisfactory' },
  { min: 50, max: 59.99, letter: 'C', points: 2.0, description: 'Satisfactory (Pass)' },
  { min: 45, max: 49.99, letter: 'C-', points: 1.5, description: 'Unsatisfactory (Warning)' },
  { min: 40, max: 44.99, letter: 'D', points: 1.0, description: 'Very Poor' },
  { min: 0, max: 39.99, letter: 'F', points: 0.0, description: 'Fail' }
];

/**
 * Convert numerical mark (0-100) to Wollo University letter grade and points
 */
export const getGradeFromMark = (mark) => {
  const rounded = Math.round(mark * 100) / 100;
  for (const grade of WOLLO_GRADE_SCALE) {
    if (rounded >= grade.min && rounded <= grade.max) {
      return {
        mark: rounded,
        letter: grade.letter,
        points: grade.points,
        description: grade.description,
        isPass: grade.points >= 2.0
      };
    }
  }
  return { mark: rounded, letter: 'F', points: 0.0, description: 'Fail', isPass: false };
};

/**
 * Calculate Semester GPA (SGPA) based on Wollo University ECTS
 * @param {Array<{ courseName: string, ects: number, mark?: number, letter?: string }>} courses
 */
export const calculateSGPA = (courses) => {
  if (!courses || courses.length === 0) {
    return { sgpa: 0, totalEcts: 0, academicStanding: 'No courses' };
  }

  let totalWeightedPoints = 0;
  let totalEcts = 0;

  const processedCourses = courses.map((course) => {
    let points = 0;
    let letter = course.letter;

    if (course.mark !== undefined && course.mark !== null) {
      const gradeInfo = getGradeFromMark(Number(course.mark));
      points = gradeInfo.points;
      letter = gradeInfo.letter;
    } else if (course.letter) {
      const match = WOLLO_GRADE_SCALE.find((g) => g.letter.toUpperCase() === course.letter.toUpperCase());
      points = match ? match.points : 0;
    }

    const ects = Number(course.ects) || 0;
    totalWeightedPoints += points * ects;
    totalEcts += ects;

    return {
      courseName: course.courseName,
      ects,
      letter,
      points,
      weightedPoints: points * ects
    };
  });

  const sgpa = totalEcts > 0 ? Number((totalWeightedPoints / totalEcts).toFixed(2)) : 0;

  // Wollo University Academic Standing
  let academicStanding = 'Good Standing';
  if (sgpa < 1.75) {
    academicStanding = 'Academic Dismissal';
  } else if (sgpa < 2.00) {
    academicStanding = 'Academic Warning';
  }

  return {
    sgpa,
    totalEcts,
    academicStanding,
    courses: processedCourses
  };
};

/**
 * "What Grade Do I Need on the Final Exam?" Calculator
 * @param {number} continuousScoreEarned - e.g. 32
 * @param {number} continuousTotalMax - e.g. 50 (if continuous is 50%)
 * @param {number} finalExamMax - e.g. 50 (if final is 50%)
 */
export const calculateWhatIfFinal = (continuousScoreEarned, continuousTotalMax = 50, finalExamMax = 50) => {
  const currentEarned = Number(continuousScoreEarned);
  const finalWeight = Number(finalExamMax);

  const targets = [
    { targetGrade: 'A+', minMarkNeeded: 90 },
    { targetGrade: 'A', minMarkNeeded: 85 },
    { targetGrade: 'A-', minMarkNeeded: 80 },
    { targetGrade: 'B+', minMarkNeeded: 75 },
    { targetGrade: 'B', minMarkNeeded: 70 },
    { targetGrade: 'B-', minMarkNeeded: 65 },
    { targetGrade: 'C+', minMarkNeeded: 60 },
    { targetGrade: 'C', minMarkNeeded: 50 } // Minimum passing grade
  ];

  const results = targets.map((t) => {
    const requiredOnFinal = t.minMarkNeeded - currentEarned;
    const requiredPercentageOnFinal = (requiredOnFinal / finalWeight) * 100;

    let status = 'Achievable';
    let message = `You need ${requiredOnFinal.toFixed(1)} / ${finalWeight} on the final exam.`;

    if (requiredOnFinal <= 0) {
      status = 'Guaranteed';
      message = `You already secured this grade!`;
    } else if (requiredOnFinal > finalWeight) {
      status = 'Not Achievable';
      message = `Requires more than 100% on the final.`;
    }

    return {
      targetGrade: t.targetGrade,
      minTotalNeeded: t.minMarkNeeded,
      requiredScoreOnFinal: Math.max(0, Number(requiredOnFinal.toFixed(1))),
      finalMax: finalWeight,
      requiredFinalPercentage: Number(requiredPercentageOnFinal.toFixed(1)),
      status,
      message
    };
  });

  return {
    continuousScoreEarned: currentEarned,
    continuousTotalMax: Number(continuousTotalMax),
    finalExamMax: finalWeight,
    predictions: results
  };
};
