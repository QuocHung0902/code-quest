export const bank = [
  {
    id: 'bank0',
    caption: 'Tổng hai số',
    instructions: 'Đọc hai số nguyên trên hai dòng. In tổng của chúng.',
    starter: '',
    tests: [
      {
        input: '2\n3',
        expected: '5',
      },
      {
        input: '-9\n5',
        expected: '-4',
      },
      {
        input: '0\n0',
        expected: '0',
      },
      {
        input: '15\n17',
        expected: '32',
      },
    ],
  },
  {
    id: 'bank1',
    caption: 'Chẵn hay lẻ',
    instructions: 'Đọc một số nguyên. In CHAN nếu số đó chẵn, ngược lại in LE.',
    starter: '',
    tests: [
      {
        input: '0',
        expected: 'CHAN',
      },
      {
        input: '-7',
        expected: 'LE',
      },
      {
        input: '12',
        expected: 'CHAN',
      },
      {
        input: '5',
        expected: 'LE',
      },
    ],
  },
  {
    id: 'bank2',
    caption: 'Đổi thời gian',
    instructions: 'Nhập tổng số giây không âm. In số giờ, phút, giây còn lại cách nhau một dấu cách.',
    starter: '',
    tests: [
      {
        input: '65',
        expected: '0 1 5',
      },
      {
        input: '3600',
        expected: '1 0 0',
      },
      {
        input: '7329',
        expected: '2 2 9',
      },
      {
        input: '0',
        expected: '0 0 0',
      },
    ],
  },
  {
    id: 'bank3',
    caption: 'Tổng số lẻ',
    instructions: 'Đọc n không âm, in tổng các số lẻ dương không vượt quá n.',
    starter: '',
    tests: [
      {
        input: '1',
        expected: '1',
      },
      {
        input: '8',
        expected: '16',
      },
      {
        input: '9',
        expected: '25',
      },
      {
        input: '0',
        expected: '0',
      },
    ],
  },
  {
    id: 'bank4',
    caption: 'Đếm nguyên âm',
    instructions:
      'Đọc một dòng chữ tiếng Anh. In số lần xuất hiện của a, e, i, o, u không phân biệt hoa thường.',
    starter: '',
    tests: [
      {
        input: 'Code Quest',
        expected: '4',
      },
      {
        input: 'PYTHON',
        expected: '1',
      },
      {
        input: 'AEioU',
        expected: '5',
      },
      {
        input: 'zzz',
        expected: '0',
      },
    ],
  },
  {
    id: 'bank5',
    caption: 'Từ ngược',
    instructions: 'Đọc một dòng văn bản. In các từ theo thứ tự ngược, ngăn cách bằng một dấu cách.',
    starter: '',
    tests: [
      {
        input: 'a b c',
        expected: 'c b a',
      },
      {
        input: 'Code   Quest',
        expected: 'Quest Code',
      },
      {
        input: 'hello',
        expected: 'hello',
      },
      {
        input: '  7  8  ',
        expected: '8 7',
      },
    ],
  },
  {
    id: 'bank6',
    caption: 'Số lớn thứ hai',
    instructions: 'Đọc các số nguyên trên một dòng. In số lớn thứ hai phân biệt hoặc NA nếu không có.',
    starter: '',
    tests: [
      {
        input: '3 2 4 4',
        expected: '3',
      },
      {
        input: '-7 -5 -9',
        expected: '-7',
      },
      {
        input: '1 1',
        expected: 'NA',
      },
      {
        input: '8 9',
        expected: '8',
      },
    ],
  },
  {
    id: 'bank7',
    caption: 'Dãy tăng',
    instructions:
      'Đọc một dãy số nguyên trên một dòng. In độ dài đoạn liên tiếp tăng nghiêm ngặt dài nhất.',
    starter: '',
    tests: [
      {
        input: '1 2 2 3 4',
        expected: '3',
      },
      {
        input: '8',
        expected: '1',
      },
      {
        input: '5 4 3',
        expected: '1',
      },
      {
        input: '-2 -1 0 1',
        expected: '4',
      },
    ],
  },
  {
    id: 'bank8',
    caption: 'Ngoặc cân bằng',
    instructions: 'Đọc chuỗi chỉ chứa ( và ). In YES nếu ngoặc cân bằng, nếu không in NO.',
    starter: '',
    tests: [
      {
        input: '()()',
        expected: 'YES',
      },
      {
        input: ')(',
        expected: 'NO',
      },
      {
        input: '(()',
        expected: 'NO',
      },
      {
        input: '(())',
        expected: 'YES',
      },
    ],
  },
  {
    id: 'bank9',
    caption: 'Bước nhảy',
    instructions:
      'Đọc n từ 0 đến 50. In số cách leo n bậc khi mỗi lần leo 1 hoặc 2 bậc. Có 1 cách leo 0 bậc.',
    starter: '',
    tests: [
      {
        input: '0',
        expected: '1',
      },
      {
        input: '5',
        expected: '8',
      },
      {
        input: '10',
        expected: '89',
      },
      {
        input: '30',
        expected: '1346269',
      },
    ],
  },
  {
    id: 'bank10',
    caption: 'Đếm cặp',
    instructions:
      'Dòng đầu là k, dòng sau là dãy số nguyên cách nhau bằng dấu cách. Đếm cặp chỉ số i < j có tổng bằng k.',
    starter: '',
    tests: [
      {
        input: '4\n2 2 2 1 3',
        expected: '4',
      },
      {
        input: '0\n-1 0 1 0',
        expected: '2',
      },
      {
        input: '8\n1 3 5',
        expected: '1',
      },
      {
        input: '5\n1 1',
        expected: '0',
      },
    ],
  },
  {
    id: 'bank11',
    caption: 'Đường đi rẻ nhất',
    instructions:
      'Nhập số dòng n, tiếp theo là n dòng của ma trận số nguyên cách nhau bằng dấu cách. Chỉ đi phải hoặc xuống. In tổng nhỏ nhất từ góc trên trái tới dưới phải, tính cả hai đầu.',
    starter: '',
    tests: [
      {
        input: '2\n1 4\n2 3',
        expected: '6',
      },
      {
        input: '1\n7',
        expected: '7',
      },
      {
        input: '3\n1 3 1\n1 5 1\n4 2 1',
        expected: '7',
      },
      {
        input: '2\n1 -2 0\n1 4 3',
        expected: '2',
      },
    ],
  },
]
