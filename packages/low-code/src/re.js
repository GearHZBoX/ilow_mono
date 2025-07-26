// function longestSubstring(input) {
//   const subStrings = [];
//   let left = 0;
//   let right = 1;
//   while (right++ < input.length) {
//     const subString = input.substring(left, right);
//     const newChar = input.charAt(right);
//     if (subString.includes(newChar)) {
//       subStrings.push(subString);
//       left = left + subString.indexOf(newChar) + 1;
//     }
//   }
//   subStrings.push(input.substring(left, right - 1));
//   const sortedSubStrings = subStrings.sort((a, b) => b.length - a.length);
//   return sortedSubStrings.filter(
//     (string) => string.length === sortedSubStrings[0].length,
//   );
// }

// /**
//  *
//  * @param {Array} arr1
//  * @param {Array} arr2
//  */
// function mergeIncArr(arr1, arr2, m, n) {
//   let cursor1 = 0;
//   let cursor2 = 0;
//   const merged = [];
//   for (let i = 0; i < m + n; i++) {
//     if (cursor1 >= m) {
//       merged.length = i;
//       merged.push(...arr2.slice(cursor2));
//       break;
//     }
//     if (cursor2 >= n) {
//       merged.length = i;
//       console.log(i, cursor1);
//       merged.push(...arr1.slice(cursor1));
//       break;
//     }
//     if (arr1[cursor1] <= arr2[cursor2]) {
//       merged[i] = arr1[cursor1];
//       cursor1++;
//     } else {
//       merged[i] = arr2[cursor2];
//       cursor2++;
//     }
//   }

//   arr1.length = 0;
//   arr1.push(...merged);

//   return arr1;
// }

// /**
//  *
//  * @param {Array<number>} arr
//  * @returns {Array<number>}
//  */
// function mergeSort(arr) {
//   if (arr.length === 1) {
//     return arr;
//   }
//   const mid = arr.length / 2;

//   const left = mergeSort(arr.slice(0, mid));
//   const right = mergeSort(arr.slice(mid, arr.length));

//   let cursor1 = 0;
//   let cursor2 = 0;

//   while (cursor1 < left.length && cursor2 < right.length) {
//     if (right[cursor2] <= left[cursor1]) {
//       left.splice(cursor1, 0, right[cursor2]);
//       cursor2++;
//       cursor1++;
//     } else {
//       cursor1++;
//     }
//   }

//   if (cursor2 < right.length) {
//     left.push(...right.slice(cursor2));
//   }

//   return left;
// }

// /**
//  *
//  * @param {number[]} arr
//  * @returns {number[]}
//  */
// function bubbleSort(arr) {
//   for (let i = 0; i < arr.length; i++) {
//     for (let j = 0; j < arr.length - i - 1; j++) {
//       if (arr[j] > arr[j + 1]) {
//         const temp = arr[j + 1];
//         arr[j + 1] = arr[j];
//         arr[j] = temp;
//       }
//     }
//   }

//   return arr;
// }

// /**
//  *
//  * @param {number[]} arr
//  * @returns {number[]}
//  */
// function selectSort(arr) {
//   for (let i = 0; i < arr.length; i++) {
//     let maxIdx = 0;
//     for (let j = 1; j < arr.length - i; j++) {
//       if (arr[j] > arr[maxIdx]) {
//         maxIdx = j;
//       }
//     }
//     const temp = arr[arr.length - i - 1];
//     arr[arr.length - i - 1] = arr[maxIdx];
//     arr[maxIdx] = temp;
//   }
//   return arr;
// }

// /**
//  *
//  * @param {number[]} arr
//  */
// function insertSort(arr) {
//   for (let i = 1; i < arr.length; i++) {
//     const value = arr[i];
//     for (let j = i - 1; j >= 0 && arr[j] > value; j--) {
//       arr[j + 1] = arr[j];
//       arr[j] = value;
//     }
//   }
//   return arr;
// }

// /**
//  *
//  * @param {number[]} arr
//  */
// function quickSort(arr) {
//   if (arr.length <= 1) {
//     return arr;
//   }
//   const pivort = arr[arr.length - 1];
//   const left = [];
//   const right = [];

//   for (let i = 0; i < arr.length - 1; i++) {
//     if (arr[i] < pivort) {
//       left.push(arr[i]);
//     } else {
//       right.push(arr[i]);
//     }
//   }

//   return [...quickSort(left), pivort, ...quickSort(right)];
// }

// /**
//  *
//  * @param {number[]} arr
//  * @param {number} left
//  * @param {number} right
//  */
// function quickSortOpti(arr, left = 0, right = arr.length - 1) {
//   if (left >= right) {
//     return arr;
//   }
//   const pivot = arr[Math.floor((left + right) / 2)];

//   let i = left;
//   let j = right;

//   while (i <= j) {
//     while (arr[i] < pivot) {
//       i++;
//     }
//     while (arr[j] > pivot) {
//       j--;
//     }
//     if (i <= j) {
//       [arr[i], arr[j]] = [arr[j], arr[i]];
//       i++;
//       j--;
//     }
//   }

//   quickSortOpti(arr, left, j);
//   quickSortOpti(arr, i, right);
//   return arr;
// }

// /**
//  *
//  * @param {number} length
//  * @returns {number[]}
//  */
// function generateArr(length) {
//   const arr = [];

//   for (let i = 0; i < length; i++) {
//     arr[i] = Math.round(Math.random() * 10000);
//   }

//   return arr;
// }

// function monit(fn, name = 'unknown', slient = true) {
//   const startTime = Date.now();
//   const res = fn();
//   if (!slient) {
//     console.log(res);
//   }
//   const endTime = Date.now();
//   console.log(`sort ${name} cost`, endTime - startTime, 'ms');
// }

// (function () {
//   const case1 = generateArr(100000);
//   monit(() => bubbleSort([...case1]), 'bubble');
//   monit(() => selectSort([...case1]), 'select');
//   monit(() => insertSort([...case1]), 'insert');
//   monit(() => mergeSort([...case1]), 'merge');
//   monit(() => quickSort([...case1]), 'quick');
//   monit(() => quickSortOpti([...case1]), 'quick-opti');
// })();

// class Koa {
//   middlewares = [];

//   next() {
//     const middleware = this.middlewares.shift();

//     if (!middleware) {
//       console.log('biz process');
//       return;
//     }

//     middleware(this.next.bind(this));
//   }

//   use(fn) {
//     this.middlewares.push(fn);
//   }

//   run() {
//     this.next();
//   }
// }

// const koa = new Koa();

// const middleware1 = (next) => {
//   console.log('im middleware1 begin');
//   next();
//   console.log('im middleware1 end');
// };

// const middleware2 = (next) => {
//   console.log('im middleware2 begin');
//   next();
//   console.log('im middleware2 end');
// };

// koa.use(middleware1);
// koa.use(middleware2);

// koa.run();

/**
 * 题目描述
以数组 intervals 表示若干个区间的集合，其中单个区间为 
intervals[i] = [starti, endi] 。请你合并所有重叠的区间，并返回 一个不重叠的区间数组，该数组需恰好覆盖输入中的所有区间 。

示例 1：
输入：intervals = [[1,3],[2,6],[8,10],[15,18]]
输出：[[1,6],[8,10],[15,18]]
解释：区间 [1,3] 和 [2,6] 重叠, 将它们合并为 [1,6].
示例 2：
输入：intervals = [[1,4],[4,5]]
输出：[[1,5]]
解释：区间 [1,4] 和 [4,5] 可被视为重叠区间。
 */

/**
 *
 * @param {[number, number][]} intervals
 */
function mergeIntervals(intervals) {
  let mergeCursor = 0;
  intervals = intervals.sort((a, b) => a[0] - b[0]);
  while (mergeCursor < intervals.length - 1) {
    if (hasCoincedence(intervals[mergeCursor], intervals[mergeCursor + 1])) {
      const newInterval = [
        intervals[mergeCursor][0],
        intervals[mergeCursor + 1][1],
      ];
      intervals.splice(mergeCursor, 2, newInterval);
      continue;
    }
    mergeCursor++;
  }

  return intervals;
}

function hasCoincedence(interval1, interval2) {
  return interval1[1] >= interval2[0] && interval1[0] <= interval2[1];
}
// console.log(hasCoincedence([1, 3], [2, 6]));
const case1 = [
  [1, 3],
  [2, 6],
  [8, 10],
  [15, 18],
];
const case2 = [
  [1, 4],
  [4, 5],
];

const case3 = [
  [2, 6],
  [1, 3],
  [8, 10],
  [15, 18],
];

// console.log(mergeIntervals(case1));
// console.log(mergeIntervals(case2));
// console.log(mergeIntervals(case3));

const foo = { a: 1, b: { c: 2 } };

const freezedFoo = Object.freeze(foo);
Reflect