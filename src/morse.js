export const morseMap = {
  'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
  'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
  'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
  'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
  'Y': '-.--', 'Z': '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.'
};

export const reverseMorseMap = Object.entries(morseMap).reduce((acc, [char, code]) => {
  acc[code] = char;
  return acc;
}, {});

// Build dichotomous tree structure for visualization
export const buildTree = () => {
  const root = { char: 'START', code: '', dot: null, dash: null };
  
  Object.entries(morseMap).forEach(([char, code]) => {
    // Only letters for the main tree to avoid excessive clutter (up to depth 4)
    if (code.length > 4) return;

    let current = root;
    for (let i = 0; i < code.length; i++) {
      const symbol = code[i];
      if (symbol === '.') {
        if (!current.dot) current.dot = { char: '', code: code.slice(0, i + 1), dot: null, dash: null };
        current = current.dot;
      } else if (symbol === '-') {
        if (!current.dash) current.dash = { char: '', code: code.slice(0, i + 1), dot: null, dash: null };
        current = current.dash;
      }
    }
    current.char = char;
  });
  
  return root;
};

export const morseTree = buildTree();
