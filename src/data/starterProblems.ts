import type { Problem } from '../types/dsa';

export function buildStarterTemplate(functionName: string, paramsText: string): string {
  const cleanFn = functionName.trim() || 'solve';
  const cleanParams = paramsText.trim() || 'input';
  return `/**
 * @param {any} ${cleanParams.split(',').map((p) => p.trim()).filter(Boolean).join(', ')}
 * @return {any}
 */
function ${cleanFn}(${cleanParams}) {
  // Write your solution here
  
}
`;
}

export function createStarterProblems(ownerId = 'local'): Problem[] {
  const now = Date.now();
  return [
    {
      id: 'starter-two-sum',
      ownerId,
      title: 'Target Pair Indices',
      statement:
        'Given an array of integers nums and an integer target, return the two indices [i, j] (i < j) such that nums[i] + nums[j] === target.\n\nAssume each input has exactly one valid pair, and you cannot use the same element twice.',
      topic: 'Hash Map',
      difficulty: 'Easy',
      status: 'Unsolved',
      functionName: 'twoSum',
      paramsText: 'nums, target',
      starterCode: `function twoSum(nums, target) {\n  // Use a Map to track seen values and their indices\n  \n}\n`,
      currentCode: `function twoSum(nums, target) {\n  // Use a Map to track seen values and their indices\n  \n}\n`,
      constraints: '2 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9',
      notes: 'Store each visited number -> index in a hash map for O(n) lookup.',
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(n)',
      testCases: [
        {
          id: 'tc-1',
          argsText: '[2, 7, 11, 15], 9',
          expectedText: '[0, 1]',
          explanation: 'nums[0] + nums[1] = 2 + 7 = 9.',
        },
        {
          id: 'tc-2',
          argsText: '[3, 2, 4], 6',
          expectedText: '[1, 2]',
          explanation: 'nums[1] + nums[2] = 2 + 4 = 6.',
        },
        {
          id: 'tc-3',
          argsText: '[3, 3], 6',
          expectedText: '[0, 1]',
          explanation: 'Duplicate values at distinct indices 0 and 1 sum to 6.',
        },
      ],
      lastRuntimeMs: 0,
      createdAtMs: now - 300000,
      updatedAtMs: now - 300000,
    },
    {
      id: 'starter-first-unique-char',
      ownerId,
      title: 'First Non-Repeating Character',
      statement:
        'Given a lowercase string s, find the first character that appears only once in the string and return its 0-based index.\n\nIf every character repeats or the string is empty, return -1.',
      topic: 'Strings',
      difficulty: 'Easy',
      status: 'Unsolved',
      functionName: 'firstUniqChar',
      paramsText: 's',
      starterCode: `function firstUniqChar(s) {\n  // Count frequencies first, then scan left to right\n  \n}\n`,
      currentCode: `function firstUniqChar(s) {\n  // Count frequencies first, then scan left to right\n  \n}\n`,
      constraints: '0 <= s.length <= 10^5\ns consists of lowercase English letters.',
      notes: '',
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(1)',
      testCases: [
        {
          id: 'tc-1',
          argsText: '"algodraft"',
          expectedText: '1',
          explanation: "'a' appears twice (index 0 and 6), so 'l' at index 1 is first unique.",
        },
        {
          id: 'tc-2',
          argsText: '"loveleetcode"',
          expectedText: '2',
          explanation: "'v' at index 2 appears only once.",
        },
        {
          id: 'tc-3',
          argsText: '"aabbcc"',
          expectedText: '-1',
          explanation: 'Every character appears more than once.',
        },
      ],
      lastRuntimeMs: 0,
      createdAtMs: now - 200000,
      updatedAtMs: now - 200000,
    },
    {
      id: 'starter-longest-unique-window',
      ownerId,
      title: 'Longest Substring Without Repeating Characters',
      statement:
        'Write a function that accepts a string s and returns the length of the longest contiguous substring that contains no duplicate characters.',
      topic: 'Sliding Window',
      difficulty: 'Medium',
      status: 'Unsolved',
      functionName: 'lengthOfLongestSubstring',
      paramsText: 's',
      starterCode: `function lengthOfLongestSubstring(s) {\n  // Expand right pointer and shrink left pointer on duplicate\n  \n}\n`,
      currentCode: `function lengthOfLongestSubstring(s) {\n  // Expand right pointer and shrink left pointer on duplicate\n  \n}\n`,
      constraints: '0 <= s.length <= 5 * 10^4\ns consists of English letters, digits, symbols and spaces.',
      notes: '',
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(min(n, m))',
      testCases: [
        {
          id: 'tc-1',
          argsText: '"abcabcbb"',
          expectedText: '3',
          explanation: 'The longest substring without repeats is "abc" with length 3.',
        },
        {
          id: 'tc-2',
          argsText: '"bbbbb"',
          expectedText: '1',
          explanation: 'The longest substring without repeats is "b".',
        },
        {
          id: 'tc-3',
          argsText: '"pwwkew"',
          expectedText: '3',
          explanation: 'The answer is "wke" with length 3.',
        },
      ],
      lastRuntimeMs: 0,
      createdAtMs: now - 100000,
      updatedAtMs: now - 100000,
    },
  ];
}
