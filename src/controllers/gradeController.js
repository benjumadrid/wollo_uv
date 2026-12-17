import {
  WOLLO_GRADE_SCALE,
  getGradeFromMark,
  calculateSGPA,
  calculateWhatIfFinal
} from '../services/wolloGradingService.js';

export const getScale = (req, res) => {
  return res.json({
    university: 'Wollo University',
    curriculum: 'Ethiopian Higher Education Harmonized Modular Policy',
    scale: WOLLO_GRADE_SCALE
  });
};

export const calculateCourse = (req, res) => {
  const { continuousMark, finalExamMark, continuousWeight = 50, finalWeight = 50 } = req.body;

  if (continuousMark === undefined && finalExamMark === undefined) {
    return res.status(400).json({ error: 'Please provide continuousMark or finalExamMark' });
  }

  const cMark = Number(continuousMark) || 0;
  const fMark = Number(finalExamMark) || 0;
  const total = Number((cMark + fMark).toFixed(2));

  const result = getGradeFromMark(total);

  return res.json({
    continuousMark: cMark,
    continuousWeight: Number(continuousWeight),
    finalExamMark: fMark,
    finalWeight: Number(finalWeight),
    totalMark: total,
    grade: result
  });
};

export const calculateGpa = (req, res) => {
  const { courses } = req.body;

  if (!courses || !Array.isArray(courses)) {
    return res.status(400).json({ error: 'Please provide an array of courses with ects and mark/letter' });
  }

  const result = calculateSGPA(courses);
  return res.json(result);
};

export const whatIf = (req, res) => {
  const { continuousScoreEarned, continuousTotalMax = 50, finalExamMax = 50 } = req.body;

  if (continuousScoreEarned === undefined) {
    return res.status(400).json({ error: 'continuousScoreEarned is required' });
  }

  const result = calculateWhatIfFinal(
    Number(continuousScoreEarned),
    Number(continuousTotalMax),
    Number(finalExamMax)
  );

  return res.json(result);
};
