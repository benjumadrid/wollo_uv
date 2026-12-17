/**
 * Wollo University - Kombolcha Institute of Technology (KIOT)
 * Official Campus Configuration & Metadata
 */

export const KIOT_CAMPUS_CONFIG = {
  campusName: 'Kombolcha Institute of Technology (KIOT)',
  university: 'Wollo University',
  location: 'Kombolcha, Amhara Region, Ethiopia',

  // Default and available departments
  defaultDepartment: 'Information Systems',
  departments: [
    'Freshman',
    'Remedial',
    'Architecture',
    'Chemical Engineering',
    'Civil Engineering',
    'Computer Science',
    'Construction Technology & Management (CoTM)',
    'Electrical & Computer Engineering',
    'Fashion Design',
    'Garment Engineering',
    'Hydraulic & Water Resources Engineering',
    'Industrial Engineering',
    'Information Systems', // Default
    'Information Technology',
    'Leather Engineering',
    'Mechanical Engineering',
    'Mechatronics Engineering',
    'Software Engineering',
    'Textile Engineering',
    'Water Resource & Irrigation Engineering'
  ],

  // KIOT Dormitory Blocks structure (verified by KIOT students)
  dormBlocks: {
    girlsBlocks: [
      { id: 'block_01', name: 'Block 01 (Women Senior)', active: true },
      { id: 'block_02', name: 'Block 02 (Women Senior)', active: true },
      { id: 'block_03', name: 'Block 03 (Women Senior)', active: true },
      { id: 'block_04', name: 'Block 04 (Women Senior)', active: true },
      { id: 'block_05', name: 'Block 05 (Women Senior)', active: true },
      { id: 'block_06', name: 'Block 06 (Women Freshman)', active: true },
      { id: 'block_07', name: 'Block 07 (Women Freshman)', active: true },
      { id: 'block_08', name: 'Block 08 (Women Senior)', active: true },
      { id: 'block_09', name: 'Block 09 (Women Remedial)', active: true },
      { id: 'block_15', name: 'Block 15 (Women Remedial)', active: true }
    ],
    boysBlocks: [
      { id: 'block_10', name: 'Block 10 (Burned Building - Closed)', active: false },
      { id: 'block_11', name: 'Block 11 (Men Senior)', active: true },
      { id: 'block_12', name: 'Block 12 (Men Senior)', active: true },
      { id: 'block_13', name: 'Block 13 (Men Senior)', active: true },
      { id: 'block_14', name: 'Block 14 (Men Senior)', active: true },
      { id: 'block_16', name: 'Block 16 (Closed)', active: false },
      { id: 'block_17', name: 'Block 17 (Closed)', active: false },
      { id: 'block_18', name: 'Block 18 (Men Senior)', active: true },
      { id: 'block_19', name: 'Block 19 - Ancharo (Men Remedial)', active: true },
      { id: 'block_20', name: 'Block 20 - Ancharo (Men Remedial)', active: true },
      { id: 'block_21', name: 'Block 21 - Ancharo (Men Remedial)', active: true },
      { id: 'block_22', name: 'Block 22 - Ancharo (Men Remedial)', active: true },
      { id: 'block_23', name: 'Block 23 - Ancharo (Men Remedial)', active: true },
      { id: 'block_24', name: 'Block 24 - Ancharo (Men Remedial)', active: true },
      { id: 'block_25', name: 'Block 25 - Ancharo (Men Remedial)', active: true },
      { id: 'block_26', name: 'Block 26 - Ancharo (Men Remedial)', active: true },
      { id: 'block_27', name: 'Block 27 - White House (Men Freshman)', active: true },
      { id: 'block_28', name: 'Block 28 - White House (Men Freshman)', active: true }
    ]
  },

  // Key campus landmarks for Lost & Found and navigation
  campusHotspots: [
    'KIOT Main Library (Ground / 1st Floor)',
    'Gibbi Student Cafeteria & Lounge',
    'Block 04 Lecture Halls',
    'Block 27/28 "Whitehouse" Grounds',
    'Ancharo Block Compound',
    'KIOT Football Pitch & Sport Center',
    'Main Gate & Student Union Office',
    'Computing Labs (Lab 1 - Lab 4)'
  ]
};
