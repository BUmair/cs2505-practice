
(function (CS) {
  'use strict';
  const R = String.raw;

  CS.STRATEGIES = {
    group4: 'Group the bits in fours from the right and turn each group into one hex digit.',
    placevalue: 'Write each digit times its place value (a power of the base) and add them up.',
    divide: 'Divide by the target base again and again and read the remainders from the bottom up.',
    twos: 'Write the positive value in binary, flip every bit, then add 1.',
    msb: 'Look at the most significant bit: if it is 1 in a signed type the value is negative (subtract 2ⁿ).',
    bitwise: 'Write both values in binary, line them up, and apply the operator one column at a time.',
    shift: 'Write the bits, slide them, fill the gap (0s, or copies of the sign bit for signed right shifts) and drop what falls off.',
    mask: 'Build a mask with 1 << k, then use | to set, & ~ to clear and ^ to toggle.',
    endian: 'Draw the bytes in memory, lowest address first; on our little-endian machine the least significant byte comes first.',
    ptrtrace: 'Draw the array as boxes and move the pointer one element (not one byte) per step.',
    sizeof: 'Write down the size of each type on our 64-bit machine (char 1, short 2, int 4, long 8, double 8, pointer 8) and add.',
    readdecl: 'Read every declaration and its type first, then trace the code line by line.',
    asmtrace: 'Keep a table of registers and memory and update it one instruction at a time (source first, destination second).',
    addrformula: 'Use the address formula D(B, I, S) = D + B + I × S.',
    opposite: 'The jump after cmp tests the OPPOSITE of the C condition, so it can skip the body.',
    stackdraw: 'Draw the stack growing downward; every push or call subtracts 8, every pop or ret adds 8.',
    framesum: 'Add up the bytes of every local variable.',
    cmdparts: 'Split the command into name, options and arguments and check each against the man page synopsis.',
    perm: 'Write rwx for user, group and other; r = 4, w = 2, x = 1.',
    quote: 'Decide what the shell expands: $var expands inside double quotes, nothing expands inside single quotes.',
    memlife: 'For every malloc/calloc find its matching free, and ask where the memory lives and when it dies.',
    stringterm: "Count characters up to the first '\\0', and remember the terminator needs its own byte.",
    compile: 'Walk the build: preprocess → compile → assemble → link, and ask which step the problem belongs to.',
    scope: 'Ask three questions: where is the name visible (scope), how long does it live (lifetime), can other files see it (linkage)?',
    codewrite: 'Write the header first, handle the edge cases, then the loop, then the return.',
    debug: 'Read the code line by line checking bounds (< vs <=), initialization, declaration order, frees and NULL checks.',
    convention: 'Use the calling convention: arguments in %rdi, %rsi, %rdx, %rcx, %r8, %r9; return value in %rax.',
    ctrlshape: 'Look at jump directions: forward jumps make if/else, a backward jump makes a loop; a jmp to the test first means while.'
  };

  // Misconceptions: what went wrong, how to fix the thinking, and a second explanation from a different angle.
  CS.MIS = {
    'hex-reverse': { t: 'Writing hex digits in the wrong order', fix: 'Each group of 4 bits keeps its position: the leftmost group becomes the leftmost hex digit.', alt: 'Think of hex as a "zoomed out" view of binary: you are only relabelling each block of 4, never moving blocks around.' },
    'hex-digit': { t: 'Mixing up letter values A–F', fix: 'A=10, B=11, C=12, D=13, E=14, F=15. Write the table on your index card.', alt: 'Count up from 9: the next six values need single symbols, so they borrow letters in order: A is 10 and F is 15 (1111).' },
    'place-value': { t: 'Using base-10 place values in another base', fix: 'In hex the places are 1, 16, 256…; in binary 1, 2, 4, 8…', alt: 'A digit is "how many of this place". In 0x2A there are 2 sixteens and 10 ones: 32 + 10 = 42.' },
    'sign-magnitude': { t: 'Making a negative by only setting the top bit', fix: "C uses two's complement: flip the bits of the positive value and add 1.", alt: 'Check with the odometer idea: −1 must be the number that becomes 0 when you add 1, and 0xFF + 1 rolls over to 0x00. So −1 is 0xFF, not 0x81.' },
    'ones-complement': { t: 'Flipping the bits but forgetting to add 1', fix: 'Flip, THEN add 1. Check: the result plus the positive value should give 256 (for 8 bits).', alt: 'Shortcut: −k in 8 bits is just 256 − k. For −4: 256 − 4 = 252 = 0xFC.' },
    'signed-as-unsigned': { t: 'Reading a signed byte as if it were unsigned', fix: 'For int8_t, any byte from 0x80 to 0xFF is negative: its value is (unsigned value) − 256.', alt: 'The top bit of a signed byte is worth −128 instead of +128. 0xA1 = −128 + 33 = −95.' },
    'unsigned-negative': { t: 'Expecting an unsigned variable to hold a negative value', fix: 'Assigning −k to an unsigned type keeps the bit pattern; the value becomes 2ⁿ − k.', alt: 'Unsigned types have no minus sign at all, so −1 wraps around to the largest value (255 for uint8_t).' },
    'range-bits': { t: 'Getting the range of a type wrong', fix: 'Signed n-bit: −2ⁿ⁻¹ to 2ⁿ⁻¹−1. Unsigned n-bit: 0 to 2ⁿ−1. One bit is spent on the sign.', alt: 'An 8-bit type has 256 patterns. Unsigned uses them all for 0–255; signed splits them: 128 negatives (−128…−1) and 128 non-negatives (0…127).' },
    'big-endian': { t: 'Assuming big-endian byte order', fix: 'Our x86-64 machine is little-endian: the least significant byte (the last two hex digits) is at the lowest address.', alt: 'Read the hex number from the RIGHT two digits at a time; that is the order the bytes appear in memory, starting at the address of the variable.' },
    'signed-unsigned-compare': { t: 'Forgetting that int is converted to unsigned in a mixed comparison', fix: 'When int meets unsigned int, the int becomes unsigned; a negative int turns into a huge number.', alt: 'The CPU compares bit patterns. −1 is all 1s, which as unsigned is the biggest value, so "−1 < 3" is false.' },
    'xor-or': { t: 'Confusing XOR with OR', fix: 'XOR (^) is 1 only where the bits DIFFER; OR (|) is 1 where either bit is 1.', alt: 'XOR is "one or the other but not both". 1 ^ 1 = 0, but 1 | 1 = 1.' },
    'bit-op': { t: 'Applying the wrong bitwise operator', fix: '& keeps 1 only if both are 1; | if either; ^ if they differ.', alt: 'Use & to filter bits out, | to switch bits on, ^ to flip bits.' },
    'unsigned-arith-shift': { t: 'Filling with 1s when shifting an unsigned value', fix: 'Unsigned values always shift in 0s from the left (logical shift). Only signed values copy the sign bit.', alt: 'An unsigned number has no sign to keep, so there is nothing to copy: the empty spots become 0.' },
    'shift-direction': { t: 'Shifting in the wrong direction', fix: '<< moves bits left (×2 each step); >> moves bits right (÷2 each step).', alt: 'The arrows point the way the bits travel.' },
    'tilde-caret': { t: 'Using ^ (XOR) where ~ (NOT) was meant', fix: '~x flips every bit of x. ^ needs two operands. To clear bit k: x & ~(1 << k).', alt: 'Look closely: ~ is the wavy tilde (one operand), ^ is the caret (between two operands). This is a common trap.' },
    'mask-and': { t: 'ANDing with the bare mask to clear a bit', fix: 'x & (1 << k) keeps ONLY bit k. To clear bit k, AND with the inverted mask: x & ~(1 << k).', alt: 'An AND mask says "keep the bits where I have 1s". To remove one bit you need 1s everywhere except that bit.' },
    'bit-numbering': { t: 'Counting bits from 1 instead of 0', fix: 'Bit 0 is the least significant bit, so bit k is 1 << k.', alt: '1 << 0 = 1 is bit 0. 1 << 2 = 4 is bit 2.' },
    'int8-overflow': { t: 'Forgetting that an 8-bit variable drops the high bits', fix: 'After x << 2 is stored into int8_t only the low 8 bits remain, and the result may turn negative.', alt: 'Picture a byte-sized box: anything shifted past bit 7 falls off the edge.' },
    'tilde-negates': { t: 'Thinking ~x is −x (or mixing up ! and ~)', fix: "~x flips all bits; in two's complement that equals −x − 1. !x is logical NOT: 1 if x is 0, else 0.", alt: '~0 is all ones = −1, not −0. So ~5 = −6.' },
    'ptr-changes-array': { t: 'Thinking that moving a pointer changes the array', fix: 'p++ moves the pointer; the array elements stay where they were.', alt: 'The pointer is a finger on a list. Moving your finger does not rewrite the list.' },
    'ptr-arith-bytes': { t: 'Adding bytes instead of elements in C pointer arithmetic', fix: 'In C, p + 1 moves sizeof(*p) bytes automatically. (In assembly you DO add bytes yourself.)', alt: 'C counts in elements, assembly counts in bytes. *(arr + 3) is arr[3]; in assembly that address is arr + 12 for ints.' },
    'missing-deref': { t: 'Confusing an address with the value stored there', fix: 'p is the address; *p is the value at that address. &x is the address of x.', alt: 'An address is a house number; * means "go inside the house and look".' },
    'bounds': { t: 'Expecting C to check array bounds', fix: 'C never checks an index. Reading or writing past the end is undefined behaviour: it may print garbage, corrupt other data or crash.', alt: 'An array name is just a starting address. a[10] means *(a + 10): C computes the address and goes there, whether or not your array is that long.' },
    'off-by-one': { t: 'Off-by-one indexing', fix: 'Indexes start at 0; a loop over n items uses i < n.', alt: 'The last valid index of an n-element array is n − 1.' },
    'sizes-32bit': { t: 'Using 32-bit sizes for pointers and long', fix: 'On our 64-bit container pointers and long are 8 bytes; int is 4.', alt: 'A 64-bit machine has 64-bit addresses, so every pointer is 8 bytes no matter what it points to.' },
    'bits-vs-bytes': { t: 'Mixing up bits and bytes', fix: '1 byte = 8 bits. sizeof and assembly suffixes count bytes.', alt: 'movl moves 4 BYTES (32 bits). Answering in bits instead of bytes loses points.' },
    'ident-rules': { t: 'Identifier naming rules', fix: 'Letters, digits and _ only; must not start with a digit; must not be a keyword.', alt: 'Ask: could the compiler mistake it for a number, an operator or a keyword? 3dave looks like a number, d&ve has an operator.' },
    'scanf-f-double': { t: 'Using %f to read a double with scanf', fix: 'scanf needs %lf for double (%f is float). printf accepts %f for double.', alt: 'scanf writes into your variable, so it must know the exact size: %f writes 4 bytes, %lf writes 8.' },
    'format-mismatch': { t: 'Format specifier does not match the type', fix: '%d int, %ld long, %lu unsigned long, %f/%lf double, %c char, %s string, %x hex.', alt: 'printf reads raw bytes as the type you name; name the wrong type and it misreads them.' },
    'scanf-amp': { t: 'Missing or extra & in scanf', fix: 'scanf needs addresses: &count for an int, but an array name like name is already an address.', alt: 'scanf is pass-by-pointer: it needs to know WHERE to write.' },
    'perm-octal': { t: 'Converting permission digits wrongly', fix: 'Digits are user, group, other; each digit is r(4) + w(2) + x(1).', alt: 'rwx is a 3-bit binary number: rw- = 110 = 6, r-x = 101 = 5.' },
    'chmod-names': { t: 'Putting user names in chmod', fix: 'Symbolic chmod uses classes: u (owner), g (group), o (others), a (all).', alt: 'chmod cannot name people; give rights to the group they belong to instead.' },
    'perm-class': { t: 'Picking the wrong permission class', fix: 'In -rwxr-x--- the triples are user, group, other in that order.', alt: 'Skip the first character (type), then read three letters at a time: u | g | o.' },
    'glob-prefix': { t: 'Wildcard that only matches the start of a name', fix: 'Put * on both sides to match text anywhere: *log*.', alt: 'log* means "starts with log". *log means "ends with log". *log* means "contains log".' },
    'cp-order': { t: 'Swapping source and destination', fix: 'cp SOURCE DEST: what you copy first, where it goes second.', alt: 'Read it as a sentence: "copy THIS to THERE".' },
    'mv-vs-cp': { t: 'Using mv when a copy is needed', fix: 'mv moves/renames (the original is gone); cp copies.', alt: 'After mv there is still one file; after cp there are two.' },
    'mv-overwrite': { t: 'Overwriting a file before saving it', fix: 'mv and cp silently replace the destination. Save a temporary copy first.', alt: 'Like swapping two cups of liquid, you need a third cup.' },
    'rm-dir': { t: 'Using rm/rmdir on the wrong kind of target', fix: 'rmdir removes EMPTY directories; rm removes files (rm -r for directories with contents).', alt: 'rm refuses directories unless you say -r; rmdir refuses files and non-empty directories.' },
    'path-root': { t: 'Confusing / with ~', fix: '/ is the root of the whole file system; ~ is your home directory.', alt: 'An absolute path starts from / ("the front gate"); ~ is your own room inside.' },
    'path-dot': { t: 'Mixing up . and ..', fix: '. is the current directory, .. is its parent.', alt: 'One dot: "here". Two dots: "one step up".' },
    'tar-flags': { t: 'Wrong tar flags', fix: 'c create, x extract, t list, v verbose, f the archive file name comes next, z gzip.', alt: 'Read tar -cvf a.tar as "create, verbosely, the file a.tar".' },
    'zip-unzip': { t: 'Mixing up zip, unzip and tar', fix: 'zip makes .zip files, unzip extracts them; tar only handles .tar archives.', alt: 'Each format has its own tools: tar ↔ .tar, zip/unzip ↔ .zip.' },
    'bash-quote': { t: 'Quote and $ rules in bash', fix: '$var reads a variable; "..." expands $var; \'...\' prints it literally.', alt: 'Double quotes are "soft" (expand variables, keep spaces); single quotes are "hard" (no expansion at all).' },
    'bash-spaces': { t: 'Spaces around = in bash', fix: 'Write x=5 with no spaces; x = 5 runs a command named x.', alt: 'Bash splits on spaces first. "x = 5" becomes three words: a command and two arguments.' },
    'bash-special': { t: 'Mixing up bash special variables', fix: '$# count of arguments, $@/$* all arguments, $? last exit status, $0 script name, $1… positional arguments.', alt: '# is "number of", @ is "all of them", ? is "how did the last command go".' },
    'bash-test-syntax': { t: 'Bash test syntax', fix: 'Use [[ condition ]] with spaces inside the brackets, then ; then; finish with fi.', alt: '[[ is itself a command word, so it needs spaces around it like any other word.' },
    'bash-numeric': { t: 'String comparison where numbers were meant', fix: 'Use -eq -ne -lt -le -gt -ge for numbers inside [[ ]].', alt: 'Inside [[ ]], < compares like a dictionary: "10" comes before "9".' },
    'bash-func-args': { t: 'Function arguments in bash', fix: 'Inside a function, $1, $2, $# refer to the function\'s arguments, not the script\'s.', alt: 'Calling a function is like running a tiny script: it gets its own $1.' },
    'file-test': { t: 'Wrong file test operator', fix: '-e exists, -f regular file, -d directory, -r readable, -w writable, -x executable.', alt: 'The letter names the property: d irectory, f ile, e xists, x ecute.' },
    'append-overwrite': { t: 'Mixing up > and >>', fix: '> empties the file and writes; >> adds to the end.', alt: 'One arrow replaces, two arrows add.' },
    'glob-vs-brace': { t: 'Confusing brace expansion with wildcards', fix: '{a,b} and {1..3} always produce words; * and ? only match existing files.', alt: 'Braces are a generator, wildcards are a search.' },
    'no-room-null': { t: "No room for the '\\0' terminator", fix: "Allocate strlen + 1 bytes: one extra for '\\0'.", alt: 'A C string is "letters + one invisible stop sign". The stop sign needs a seat too.' },
    'malloc-two-args': { t: 'Giving malloc two arguments', fix: 'malloc(total_bytes) takes one argument; calloc(count, size) takes two.', alt: 'm-alloc = "memory": one total. c-alloc = "count": count and size.' },
    'strlen-null': { t: "Misreading where strlen stops", fix: "strlen counts characters until the first '\\0'. The digit '0' is an ordinary character.", alt: "'0' is ASCII 48; '\\0' is value 0. Only the value 0 ends a string." },
    'sizeof-strlen': { t: 'Mixing up sizeof and strlen', fix: "sizeof(array) counts the '\\0' (the whole array); strlen does not.", alt: 'sizeof is about storage, strlen is about text.' },
    'struct-free-inner': { t: 'Freeing a struct but not the memory it points to', fix: 'Free inner allocations first: free(s->string); then free(s);', alt: 'Each malloc/calloc needs exactly one free. Count them: 6 allocations need 6 frees.' },
    'gcc-o': { t: 'How -o works', fix: '-o takes the very next word as the output file name. Without -o the output is a.out.', alt: 'Read -o as "output called…": whatever comes next is the name, even "-g".' },
    'gcc-headers': { t: 'Listing header files on the gcc command line', fix: 'Only .c files go on the command line; headers are pulled in by #include.', alt: 'Headers are pasted in by the preprocessor, so the compiler already sees them.' },
    'linker-missing': { t: 'Leaving a .c file out of the build', fix: '"undefined reference" means the linker never saw the function\'s definition: add its .c file.', alt: 'The header PROMISES the function exists; the .c file DELIVERS it. The linker needs the delivery.' },
    'gcc-stages': { t: 'Order or job of the build stages', fix: 'preprocess (#include/#define) → compile (C → assembly) → assemble (→ .o) → link (→ executable).', alt: 'Think of a factory line: copy-paste the headers, translate to assembly, translate to machine code, then glue the pieces.' },
    'reg-size': { t: 'Register name sizes', fix: '%rax 64-bit, %eax its low 32 bits, %ax low 16, %al low 8. They are the same register.', alt: 'Nested boxes: %al ⊂ %ax ⊂ %eax ⊂ %rax.' },
    'suffix': { t: 'Instruction size suffixes', fix: 'b = 1 byte, w = 2, l = 4, q = 8.', alt: 'byte, word, long, quad: each doubles the one before.' },
    'param-regs': { t: 'Where arguments and return values go', fix: 'Arguments 1–6: %rdi, %rsi, %rdx, %rcx, %r8, %r9; more go on the stack; return value in %rax.', alt: 'Memory aid: "Diane\'s silk dress costs $89" → di, si, dx, cx, 8, 9.' },
    'lea-noscale': { t: 'Wrong address formula', fix: 'D(B, I, S) = D + B + I × S. Only the index is scaled.', alt: 'S is the element size and I the index, so I × S is "how many bytes to skip"; then add the base and the offset.' },
    'lea-deref': { t: 'Mixing up lea/mov and parentheses', fix: 'Parentheses with mov read or write memory (dereference). lea only computes the address.', alt: 'lea is "&", mov with ( ) is "*".' },
    'operand-order': { t: 'AT&T operand order', fix: 'op SOURCE, DESTINATION: the right-hand operand is the one that changes.', alt: 'Read movl %eax, %ebx as "move eax INTO ebx".' },
    'jump-same': { t: 'Using the same condition as the C code for the skip jump', fix: 'The jump right after cmp skips the body, so it tests the OPPOSITE condition.', alt: 'The jump is the "escape hatch": you take it exactly when the body should NOT run.' },
    'rbp-sign': { t: 'Positive offsets for locals', fix: 'Locals sit below the base pointer: -4(%rbp), -8(%rbp)…', alt: 'The stack grows down, so a function\'s own space is at addresses below %rbp.' },
    'signed-unsigned-jump': { t: 'Signed vs unsigned jumps', fix: 'Signed: jl jle jg jge. Unsigned: jb jbe ja jae.', alt: 'less/greater for signed numbers, below/above for unsigned ones.' },
    'loop-count': { t: 'Counting loop iterations wrong', fix: 'Trace the counter by hand: check the starting value, the step and whether the test is < or <=.', alt: 'Write a little table of the counter after each pass and stop exactly when the test fails.' },
    'ctrl-shape': { t: 'Recognising control structures in assembly', fix: 'Forward conditional jump = if; plus a jmp over a block = if-else; jmp down to a test that jumps back up = while; body then backward jump = do-while.', alt: 'Follow the arrows: down means "skip", up means "repeat".' },
    'stack-direction': { t: 'Stack direction and push/pop order', fix: 'The stack grows toward lower addresses: push subtracts 8 then stores; pop reads then adds 8.', alt: 'Picture a stack of plates hanging from the ceiling: adding a plate moves the bottom edge DOWN.' },
    'call-push': { t: 'What call and the prologue push', fix: 'call pushes the return address (next instruction); then the callee pushes the old %rbp.', alt: 'First save "where to come back to" (call), then save "whose frame we were in" (pushq %rbp).' },
    'frame-bp': { t: 'Counting the saved base pointer in the frame', fix: 'When asked for the frame size "without the base pointer", add only the locals.', alt: 'The saved %rbp is bookkeeping, not one of your variables.' },
    'uninit-zero': { t: 'Assuming locals start at 0', fix: 'Local (automatic) variables are not initialised; their value is unpredictable until you set it.', alt: 'The stack is reused memory; whatever the last function left there is still there.' },
    'argv-index': { t: 'argc/argv counting', fix: 'argv[0] is the program name, so argc = user arguments + 1.', alt: 'argv is a list of every word typed on the command line, starting with the program itself.' },
    'java-char': { t: 'Assuming Java sizes in C', fix: 'In C char is 1 byte and there is no built-in string or bool type.', alt: 'C is closer to the hardware: a char is literally one byte.' },
    'int-division': { t: 'Integer division', fix: 'int / int truncates before the result is stored, even into a double.', alt: 'C decides the operation by the operand types, not by where the result goes. Use 7.0 / 2 for 3.5.' },
    'decl-def': { t: 'Declaration vs definition order', fix: 'Declare (prototype) or define a function before you call it.', alt: 'The compiler reads top to bottom, once. It must have met the name before it sees the call.' },
    'pass-by-value': { t: 'Expecting a function to change the caller\'s variable without a pointer', fix: 'C passes copies. To change the caller\'s variable pass &var and write through *param.', alt: 'Giving a function a value is like giving it a photocopy; giving it a pointer is giving it the address of the original.' },
    'array-param': { t: 'Expecting an array parameter to keep its size', fix: 'An array argument decays to a pointer to its first element; pass the size separately.', alt: 'Only the starting address travels to the function, not the length.' },
    'dangling-local': { t: 'Returning a pointer to a local (automatic) array', fix: 'Automatic arrays are destroyed when the function returns. Use malloc or let the caller pass the array in.', alt: 'The function\'s stack frame is torn down by leave/ret; the next call overwrites it.' },
    'null-safe': { t: 'Thinking NULL can be dereferenced', fix: 'NULL (address 0) never points to usable memory; check before dereferencing.', alt: 'NULL is "no house". There is nothing inside to read.' },
    'ptr-not-moving': { t: 'Forgetting to advance the pointer', fix: 'If the loop reads *arr, it must also do arr++ (or use *(arr + i)).', alt: 'Without arr++, you read the same box every time.' },
    'string-eq': { t: 'Comparing strings with ==', fix: 'Use strcmp(a, b) == 0. == compares addresses.', alt: 'Two different arrays can hold the same letters; == asks "same array?", strcmp asks "same letters?".' },
    'strcat-alloc': { t: 'Thinking string functions allocate memory', fix: 'strcpy/strcat write into memory you already own; they never allocate.', alt: 'They are copy machines, not storage.' },
    'literal-write': { t: 'Writing into a string literal', fix: 'char *p = "text" points to read-only memory; use char s[] = "text" for a writable copy.', alt: 'A literal is part of the program itself, which is protected.' },
    'calloc-zero': { t: 'Which allocator zeroes memory', fix: 'calloc zeroes; malloc does not.', alt: 'c for "clear".' },
    'heap-stack': { t: 'Heap vs stack', fix: 'Locals live on the stack and die at return; malloc memory lives on the heap until free.', alt: 'Stack = automatic, short-lived; heap = manual, lives until you say so.' },
    'leak-scope': { t: 'Thinking memory is freed when the pointer goes out of scope', fix: 'Only free releases heap memory. Losing the last pointer just leaks it.', alt: 'Losing the key does not give the room back to the hotel.' },
    'free-null': { t: 'Thinking free resets the pointer', fix: 'free releases the block but p still holds the old address (dangling). Set p = NULL yourself.', alt: 'free returns the room; your key card still has the old room number on it.' },
    'realloc-first': { t: 'realloc rules', fix: 'realloc(NULL, n) works like malloc; on failure it returns NULL and the old block stays valid.', alt: 'Always catch realloc\'s result in a temporary pointer.' },
    'realloc-stack': { t: 'Using realloc on non-heap memory', fix: 'realloc only works on blocks from malloc/calloc/realloc.', alt: 'The heap manager can only resize what it handed out.' },
    'leak-vs-invalid': { t: 'Reading Valgrind messages', fix: '"definitely lost" = leak; "Invalid read/write" = touching memory outside a block or after free; "Invalid free" = double free.', alt: 'Leak = forgot to give memory back; invalid = touched memory that is not yours.' },
    'valgrind-order': { t: 'Valgrind command order', fix: 'valgrind [valgrind options] ./program [program arguments].', alt: 'Valgrind is the command; your program is its argument.' },
    'dot-arrow': { t: 'Dot vs arrow', fix: 'struct variable → .field; pointer to struct → ->field.', alt: 'The arrow "follows the pointer" first.' },
    'struct-precedence': { t: '*ptr.field precedence', fix: '. binds tighter than *, so write (*ptr).field or ptr->field.', alt: 'Without parentheses C tries to find .field on the pointer itself.' },
    'struct-eq': { t: 'Comparing structs with ==', fix: 'Structs can be assigned, passed and returned, but not compared with ==; compare fields.', alt: 'C does not know which fields matter for "equal".' },
    'scope-lifetime': { t: 'Scope vs lifetime vs linkage', fix: 'Scope = where the name is visible; lifetime = how long the storage exists; linkage = visibility across files.', alt: 'A static local has small scope (one function) but a long lifetime (the whole run).' },
    'static-local': { t: 'static local variables', fix: 'A static local is initialised once and keeps its value between calls.', alt: 'It lives with the globals, but only its function can say its name.' },
    'linkage': { t: 'static and extern at file level', fix: 'static on a global or function = internal linkage (this file only); extern declares something defined in another file.', alt: 'static at file level means "private to this file".' },
    'logical-bitwise': { t: 'Logical vs bitwise operators', fix: '&& || ! work on whole truth values; & | ^ ~ work bit by bit.', alt: '5 && 2 is 1 (both true), but 5 & 2 is 0 (no common bits).' },
    'const-target': { t: 'Reading const pointer declarations', fix: 'const before * locks the target; const after * locks the pointer.', alt: 'Read right to left: "int * const p" = p is a const pointer to int.' },
    'ptr-is-value': { t: 'Thinking a cast changes the value', fix: 'Casting a pointer only changes how many bytes are read/written through it.', alt: 'The bytes in memory stay; you just look through a smaller or bigger window.' },
    'gdb-start': { t: 'Starting gdb', fix: 'Compile with -g, then run gdb ./program (the executable).', alt: 'gdb debugs the built program; -g tells gcc to keep the map back to your source.' },
    'gdb-cmds': { t: 'gdb command syntax', fix: 'break file:line, run, next, step, finish, continue, print/x var, x/4dw addr, bt, info registers.', alt: 'Write these on your index card; the exam asks for exact syntax.' },
    'gdb-next-step': { t: 'next vs step vs finish', fix: 'step goes into calls; next steps over them; finish runs to the end of the current function.', alt: 'step = "step in", next = "next line here", finish = "get me out".' },
    'cmp-changes': { t: 'Thinking cmp changes a register', fix: 'cmp only sets flags; the next jump reads them.', alt: 'cmp is a subtraction whose answer is thrown away; only the flags remember it.' },
    'reg-role': { t: 'Special register roles', fix: '%rsp top of stack, %rbp frame base, %rip next instruction, %rax return value.', alt: 'sp = stack pointer, bp = base pointer, ip = instruction pointer.' },
    'att-intel': { t: 'AT&T vs Intel syntax', fix: 'We use AT&T: op source, destination with % and $.', alt: 'If you see % on registers it is AT&T.' },
    'imm-reg': { t: '$ vs %', fix: '$ marks a constant (immediate), % a register, D(%reg) memory.', alt: '$ is "money": a fixed amount. % is a named register.' },
    'fopen-mode': { t: 'fopen modes', fix: '"r" read, "w" write (erases first), "a" append.', alt: 'w wipes, a adds.' },
    'fgets-newline': { t: 'fgets and the newline', fix: 'fgets keeps the \\n if it fits.', alt: 'fgets reads "a line", and a line ends with its newline.' },
    'scanset': { t: 'Reading up to a delimiter with scanf/fscanf', fix: '%[^,] reads everything up to (not including) a comma; %s stops only at whitespace.', alt: 'A scanset is a list of allowed characters; ^ means "anything except".' },
    'linkage-func': { t: 'Function linkage', fix: 'Functions have external linkage unless declared static.', alt: 'Any file can call it if it has the prototype.' },
    'frame-bp2': { t: 'Frame bookkeeping', fix: 'The saved base pointer and return address are not locals.', alt: 'Two 8-byte bookkeeping slots sit above each frame.' }
  };

  // ======================= Subjects and topics =======================
  CS.SUBJECTS = [
    { id: 'bash', title: 'Linux & Bash', short: 'Bash', topics: ['b1', 'b2', 'b3', 'b4', 'b5'] },
    { id: 'c', title: 'C programming', short: 'C', topics: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13', 'c14'] },
    { id: 'asm', title: 'x86-64 assembly', short: 'Assembly', topics: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] }
  ];

  const T = {};
  const topic = (id, o) => { T[id] = Object.assign({ id }, o); };

  // ---------------------------------------------------------------- b1
  topic('b1', { subject: 'bash', title: 'The command line, paths and files', weight: 1,
    pitfalls: ['«rm» deletes for good: there is no trash can on rlogin.', '«log*» only matches names that START with log; use «*log*» for "anywhere".', '«cp SOURCE DEST»: the file you have comes first.'],
    keywords: [{ label: 'path / directory', any: ['path', 'directory', 'folder'] }],
    concepts: [
      { id: 'b1.paths', title: 'Where am I? Paths and the home directory', body: R`
When you log in to rlogin (or open our Docker container) you get a **shell**: a program that reads the commands you type and runs them. Every command runs "inside" one folder, called the **current working directory**.

:::term **Directory** = folder. **Path** = the written route to a file or directory, with names separated by «/».

Files live in a tree. The top of the tree is the **root**, written «/». Your own space is your **home directory**, written «~» (for example «/home/hokie»).

~~~linesbash
pwd                     ||| print working directory: shows where you are, e.g. «/home/hokie»
cd cs2505               ||| change directory into «cs2505» (a **relative** path: starts from here)
cd /home/hokie/cs2505   ||| the same place written as an **absolute** path (starts at the root «/»)
cd ..                   ||| go up one level to the parent directory
cd ~                    ||| go to your home directory (plain «cd» does the same)
ls                      ||| list what is in the current directory
~~~

- **Absolute** paths start with «/» and work from anywhere.
- **Relative** paths start from the current directory. «.» means "here", «..» means "one level up".
- Paths can be given to almost every command: «ls ~/cs2505», «cp ../lab1.c .», «mkdir ~/notes».

:::warn Mixing up «/» and «~». «/» is the root of the entire machine; «~» is your home. «cd /» takes you far away from your files.
`, checks: ['b1-1', 'b1-2', 'b1-8'], alt: 'Think of the file system as a building. «/» is the front gate, «~» is your own room, «.» is the room you are standing in and «..» is the hallway outside it. An absolute path gives directions from the front gate; a relative path gives directions from where you stand.' },
      { id: 'b1.files', title: 'Making, copying, moving and removing', body: R`
Every Linux command has the same shape: **name**, then **options** (starting with «-»), then **arguments** (the things to act on). The manual page («man ls») shows this as the SYNOPSIS, for example «cp [OPTION]... SOURCE DEST».

~~~linesbash
mkdir labs                    ||| make directory «labs»
mkdir -p cs2505/notes         ||| «-p» makes the parent «cs2505» too if it is missing
touch notes.txt               ||| create an empty file (or update its timestamp)
cp notes.txt backup.txt       ||| copy: SOURCE first, DESTINATION second
cp notes.txt archive/old.txt  ||| copy into a directory AND give the copy a new name
mv draft.c final.c            ||| move = rename (the old name is gone)
mv final.c labs/              ||| move into a directory
rm backup.txt                 ||| remove a file. No undo!
rmdir labs                    ||| remove an EMPTY directory
rm -r labs                    ||| remove a directory and everything inside it
ls -l                         ||| long listing: permissions, owner, group, size, date
ls -a                         ||| all files, including hidden ones that start with «.»
ls -X                         ||| sort by extension
~~~

:::warn «mv» and «cp» silently overwrite an existing destination. To swap two files you need a temporary third file.

:::exam One question asked which command copies «notes.txt» into «archive» named «notes_old.txt»: «cp notes.txt archive/notes_old.txt».
`, checks: ['b1-3', 'b1-4', 'gen:cpRename', 'b1-5'], alt: 'Read each command as an English sentence: «cp notes.txt archive/old.txt» = "copy notes.txt to archive, calling it old.txt". «mv a b» = "move a so that it is now called b". If the sentence sounds backwards, the arguments are backwards.' },
      { id: 'b1.wildcards', title: 'Wildcards: naming many files at once', body: R`
The shell expands **wildcards** (also called globs) into matching file names *before* the command runs.

- «*» matches any run of characters, including none.
- «?» matches exactly one character.

With files «readme.md log_final.txt logging.c blog.txt data.csv»:

~~~linesbash
ls *log*      ||| contains "log" anywhere: log_final.txt logging.c blog.txt
ls log*       ||| STARTS with "log": log_final.txt logging.c (misses blog.txt)
ls *.txt      ||| ends with .txt: log_final.txt blog.txt
ls data.???   ||| "data." followed by exactly three characters: data.csv
rm *temp*     ||| delete every file whose name contains temp
~~~

:::warn Putting the pattern in quotes («ls "*log*"») turns wildcards off: the shell looks for a file literally named «*log*».
`, checks: ['gen:glob', 'b1-6'], alt: 'A wildcard pattern is a stencil laid over every file name in the directory. * is a stretchy gap that can be any length; ? is a gap exactly one letter wide. The shell keeps every name the stencil fits.' }
    ] });

  // ---------------------------------------------------------------- b2
  topic('b2', { subject: 'bash', title: 'Permissions and chmod', weight: 1,
    pitfalls: ['chmod letters are classes (u, g, o, a), never user names.', 'The digits go user, group, other: 750 gives the OWNER 7.', 'A new script needs «chmod +x» before «./script.sh» will run.'],
    concepts: [
      { id: 'b2.meaning', title: 'Reading rwx', body: R`
Every file has an **owner**, a **group**, and three sets of permissions. «ls -l» shows them:

~~~text
-rwxr-x--- 1 jsmith Faculty 240 Sep 20 09:15 run.sh
~~~

~~~linesbash
-          ||| file type: «-» regular file, «d» directory
rwx        ||| **user** (the owner, jsmith): read, write, execute
r-x        ||| **group** (Faculty): read and execute, no write
---        ||| **other** (everyone else): nothing
~~~

:::term **read (r)**: look at the contents (for a directory: list its names). **write (w)**: change it (for a directory: create or delete files inside). **execute (x)**: run it as a program (for a directory: enter it with «cd»).

:::warn A «-» in a position means that permission is OFF.
`, checks: ['b2-3'], alt: 'Read the 10 characters as 1 + 3 + 3 + 3: the type, then three "keys" for each of three groups of people. Each key is either present (a letter) or missing (a dash).' },
      { id: 'b2.octal', title: 'chmod with numbers', body: R`
Each rwx triple is a 3-bit binary number: **r = 4, w = 2, x = 1**. Add the ones you want.

~~~text
rwx = 4+2+1 = 7      rw- = 4+2 = 6      r-x = 4+1 = 5
r-- = 4              --- = 0
~~~

~~~linesbash
chmod 770 my_script.sh    ||| user 7 (rwx), group 7 (rwx), other 0 (---)
chmod 644 notes.txt       ||| rw- r-- r--: you can edit, everyone can read
chmod 755 run.sh          ||| rwx r-x r-x: everyone can run it, only you can edit
~~~

:::warn The first digit is the **user**, then group, then other. «chmod 077» would lock the owner out.
`, checks: ['gen:chmodNum', 'b2-2', 'b2-4'], alt: 'Each digit is just binary: rwx is the 3 bits 4-2-1. rw- is 110 in binary, which is 6. Convert each triple separately and write the three digits side by side.' },
      { id: 'b2.symbolic', title: 'chmod with letters', body: R`
The letter form changes only what you mention: **who** (u user, g group, o other, a all) + **operator** (+ add, - remove, = set exactly) + **what** (r, w, x).

~~~linesbash
chmod ug+x my_script.sh   ||| add execute for user and group
chmod g+rw grades.csv     ||| group may read and write
chmod o-r notes.txt       ||| others can no longer read
chmod +x backup.sh        ||| add execute for everyone: the usual fix for "Permission denied"
~~~

:::warn «chmod jsmith+rw file» is not valid: chmod does not take user names. Give the permission to the **group** they share.
`, checks: ['gen:chmodWho', 'b2-1', 'b2-5'], alt: 'Symbolic chmod is a small sentence: WHO, then + or -, then WHICH rights. "g+rw" = "group, add read and write".' }
    ] });

  // ---------------------------------------------------------------- b3
  topic('b3', { subject: 'bash', title: 'Archives: tar and zip', weight: 0.6,
    pitfalls: ['In tar, «f» must be followed immediately by the archive name.', '«-c» creates, «-x» extracts: one letter decides whether you pack or unpack.', 'Use «unzip» for .zip files; tar does not read them.'],
    concepts: [
      { id: 'b3.tar', title: 'tar: packing files into one archive', body: R`
«tar» bundles many files into one **archive** file (a .tar). Its options are single letters you can bunch together:

- «c» create, «x» extract, «t» list contents
- «v» verbose (print each file name)
- «f» the next word is the archive file
- «z» compress with gzip (makes .tar.gz)

~~~linesbash
tar -cvf project1.tar main.c project1.h project1.c   ||| create project1.tar from three files
tar -xvf my-tar.tar                                  ||| extract everything from my-tar.tar
tar -tf project1.tar                                 ||| list what is inside without extracting
~~~

:::warn «tar backup.tar -cf data.c» and «tar -cf data.c main.c backup.tar» are wrong: the archive name must come right after «f». The second one would overwrite «data.c»!
`, checks: ['b3-1', 'gen:tarCmd', 'b3-2'], alt: 'Read tar -cvf name.tar files as: "create (c), tell me what you do (v), into the file (f) name.tar, these files". The f is a pointer to the next word.' },
      { id: 'b3.zip', title: 'zip and unzip', body: R`
.zip files use their own pair of tools:

~~~linesbash
zip project1.zip main.c project1.h project1.c   ||| zip NAME FILES…
unzip my-zip.zip                                ||| extract
unzip -l my-zip.zip                             ||| only LIST the contents (does not extract)
~~~

:::warn Common mistakes: "Used zip instead of unzip", "unzip -l will only list", "tar commands won't work on zip files".
`, checks: ['b3-3', 'gen:zipCmd'], alt: 'zip is the packing tool, unzip the unpacking tool. tar is a different packing format with its own single tool.' }
    ] });

  // ---------------------------------------------------------------- b4
  topic('b4', { subject: 'bash', title: 'Bash scripts: variables, quoting and arguments', weight: 1.2,
    pitfalls: ['No spaces around = when you set a variable: «name=hokie».', 'Single quotes print «$var» literally; double quotes expand it.', '«$#» does not count the script name.'],
    concepts: [
      { id: 'b4.basics', title: 'What a script is and how to run it', body: R`
A **bash script** is a text file of shell commands that run one after another. You write it once and run it whenever you need the same steps.

~~~linesbash
#!/bin/bash                  ||| the **shebang**: tells the system to run this file with /bin/bash
# comments start with #     ||| ignored by bash; graders wanted comments in Project 1
echo "Archiving..."         ||| echo prints its arguments
mkdir -p archive            ||| any normal command can appear in a script
~~~

To run it:

~~~linesbash
chmod +x backup.sh   ||| give it execute permission (a new file has none)
./backup.sh          ||| run it from the current directory («./» = here)
bash backup.sh       ||| also works: ask bash to read the file directly
~~~

:::warn a script is not a C program. You do not compile it with gcc; you make it executable and run it.

:::term **Exit status**: every command ends with a number. 0 means success, anything else means failure. «exit 1» ends your script with status 1.
`, checks: ['b4-1', 'b4-6'], alt: 'A script is a recipe card. The shebang line says which cook (interpreter) reads it, chmod +x says "this card may be used", and ./ says "use the card that is right here".' },
      { id: 'b4.vars', title: 'Variables, quoting and substitution', body: R`
~~~linesbash
course=cs2505                ||| create a variable: NO spaces around =
echo course                  ||| prints the word «course» (no $, no variable)
echo $course                 ||| $ reads the variable: prints «cs2505»
echo "I take $course"        ||| double quotes: variables expand, spaces kept → «I take cs2505»
echo 'I take $course'        ||| single quotes: nothing expands → «I take $course»
count=$(ls | wc -l)          ||| command substitution: run a command, keep its output
total=$((count + 1))         ||| arithmetic expansion
echo $\{course}_notes         ||| braces mark where the name ends → «cs2505_notes»
~~~

:::exam «val=42; echo val; echo "$val"» prints «val» and then «42».

:::warn «count = 5» runs a command called «count». Bash splits words on spaces before it does anything else.

Parameter expansion tricks: «$\{#name}» length, «$\{name%.c}» remove «.c» from the end, «$\{name#lab}» remove «lab» from the start. Brace expansion: «echo lab{1..3}.c» → «lab1.c lab2.c lab3.c».
`, checks: ['gen:echoQuote', 'b4-2', 'b4-5'], alt: 'The $ sign means "look up the value of". Double quotes are a transparent bag: you can still see (expand) the variables inside. Single quotes are an opaque bag: the text goes through untouched.' },
      { id: 'b4.args', title: 'Command-line arguments and special variables', body: R`
When you run «./archive.sh my_classes fall25», bash fills in special variables:

~~~linesbash
$0     ||| the script name as typed: «./archive.sh»
$1     ||| first argument: «my_classes»
$2     ||| second argument: «fall25»
$#     ||| how many arguments: «2» (the script name is not counted)
$@     ||| all arguments as separate words (use it quoted: "$@")
$*     ||| all arguments (quoted "$*" joins them into ONE word)
$?     ||| exit status of the LAST command that ran (0 = success)
~~~

:::exam requiring exactly 2 arguments uses «if [[ $# -ne 2 ]]», not «$@» or «$0».

:::warn «$@» is the arguments themselves, «$#» is how many. Comparing «$@» with a number is a mistake.
`, checks: ['b4-4', 'gen:bashArgs', 'b4-3', 'b4-7'], alt: 'Picture the command line as a numbered list: slot 0 is the script, slots 1, 2, … are what you typed after it. $# is the count of filled slots after 0; $@ is "everything from slot 1 on".' }
    ] });

  // ---------------------------------------------------------------- b5
  topic('b5', { subject: 'bash', title: 'Bash decisions, loops, functions and redirection', weight: 1.2,
    pitfalls: ['«[[» and «]]» need spaces around them: «[[ -d archive ]]».', 'Use «-lt», «-eq»… for numbers; «<» inside [[ ]] compares text.', '«>» erases the file first; «>>» appends.'],
    concepts: [
      { id: 'b5.tests', title: 'if statements and tests', body: R`
~~~linesbash
if [[ $# -ne 2 ]]; then              ||| test: number of arguments is not equal to 2
    echo "Usage: $0 SOURCE NAME"     ||| tell the user how to call it
    exit 1                           ||| stop with a failure status
elif [[ ! -d "$1" ]]; then           ||| ! negates: "$1 is NOT a directory"
    echo "Folder $1 does not exist."
else
    echo "OK"
fi                                   ||| every if ends with fi ("if" backwards)
~~~

Number comparisons: «-eq -ne -lt -le -gt -ge». String comparisons: «==», «!=». File tests:

- «-e» exists, «-f» regular file, «-d» directory
- «-r» readable, «-w» writable, «-x» executable

:::exam «if [[ -f config.txt ]]; then» checks that a file exists. «[[-f …]]» without spaces, «( -f … )» and «-d» were the wrong options.
`, checks: ['b5-1', 'b5-3', 'b5-2', 'b5-8'], alt: 'Bash\'s [[ ... ]] is a yes/no question. The flag before a name asks what kind of thing it is (-d "is it a directory?"), and -lt between two numbers asks "is the left less than the right?".' },
      { id: 'b5.loops', title: 'Loops', body: R`
~~~linesbash
for f in *.c; do              ||| loop over every file matching *.c
    echo "found $f"
done
for arg in "$@"; do           ||| loop over every command-line argument
    echo "$arg"
done
i=1
while [[ $i -le 3 ]]; do      ||| loop while the test is true
    echo $i
    ((i++))                   ||| arithmetic: add 1 to i
done
~~~

:::warn If nothing in a while loop changes the tested variable, the loop never ends.
`, checks: ['b5-4'], alt: 'A for loop hands you one item at a time from a list; a while loop keeps going as long as its question answers yes.' },
      { id: 'b5.functions', title: 'Functions and redirection', body: R`
~~~linesbash
greet() {                    ||| define a function (no parameter list in the parentheses)
    echo "Hello $1"          ||| inside the function, $1 is the FUNCTION's first argument
    return 0                 ||| a function returns an exit status, not a value
}
greet hokie                  ||| call it like a command: prints «Hello hokie»
~~~

Redirection and pipes connect commands and files:

~~~linesbash
ls > list.txt        ||| write output into list.txt (erasing what was there)
ls >> list.txt       ||| append output to the end of list.txt
sort < names.txt     ||| read input from names.txt
ls | grep log        ||| pipe: output of ls becomes input of grep
~~~

:::exam after «cat alpha.txt >> beta.txt», beta.txt holds its old text «bar» followed on the next line by «foo».
`, checks: ['b5-5', 'gen:redirect', 'b5-6'], alt: '> is a funnel that empties the bucket first, >> is a funnel that pours on top. | is a hose from one command\'s output straight into another\'s input.' }
    ] });

  // ---------------------------------------------------------------- c1
  topic('c1', { subject: 'c', title: 'C basics: types, sizes and control flow', weight: 1,
    pitfalls: ['Local variables start with garbage, not 0.', 'On our 64-bit machine every pointer and every long is 8 bytes.', 'int / int throws away the fraction.'],
    concepts: [
      { id: 'c1.program', title: 'Your first C program, line by line', body: R`
C is a **compiled** language: you write a text file (.c), a compiler («gcc») turns it into a program the CPU can run.

~~~lines
#include <stdio.h>              ||| paste in the declarations for standard input/output (printf, scanf)
                                |||
int main(void)                  ||| every program starts running at main; it returns an int
{                               ||| a block of statements starts
    int count = 3;              ||| declare a variable: type «int», name «count», value 3
    printf("count = %d\n", count); ||| print; %d is replaced by count's value; \n = newline
    return 0;                   ||| 0 tells the shell "success" (that becomes $? in bash)
}                               ||| end of main
~~~

:::term **Variable**: a named box in memory. **Type**: what kind of value the box holds and how many bytes it takes. **Statement**: one instruction, ending in «;».

:::warn Forgetting the «;» or a closing «}» stops compilation. Read the FIRST error gcc prints; later ones are often caused by it.
`, checks: ['c1-5'], alt: 'Think of a C file as instructions for a very literal assistant. #include hands them a reference book (stdio.h), main is "start here", and each line ending in ; is one step they will do exactly as written.' },
      { id: 'c1.types', title: 'Types and their sizes', body: R`
C's primitive types and their sizes **on our 64-bit container**:

~~~text
char    1 byte     short   2 bytes    int     4 bytes    long    8 bytes
float   4 bytes    double  8 bytes    any pointer (int*, char*…)  8 bytes
~~~

Fixed-width types from «<inttypes.h>» say their size in the name: «int8_t», «uint8_t», «int16_t», «int32_t», «int64_t».

«sizeof» gives a size in **bytes**:

~~~lines
int a = 3;          ||| 4 bytes
long b = 100L;      ||| 8 bytes (the L marks a long literal)
char c = 'z';       ||| 1 byte; characters use single quotes
int total = sizeof(a) + sizeof(b) + sizeof(c);   ||| 4 + 8 + 1 = 13
~~~

:::warn Local variables are **not** set to 0. A program that prints «a» without giving it a value has the answer "no way to know", and choosing 0 lost points.

:::warn Integer division: «7 / 2» is 3. Use «7.0 / 2» to get 3.5.
`, checks: ['c1-1', 'gen:sizeofSum', 'c1-2', 'c1-7'], alt: 'A type is a box size plus instructions for reading what is in it. The same 4 bytes mean a number when the type is int and something else entirely when it is float. sizeof just asks "how big is the box?".' },
      { id: 'c1.control', title: 'Control structures (just like Java)', body: R`
C's **control structures** decide which statement runs next. They look like Java's:

~~~lines
if (x > 10) {            ||| selection: run the block only when the condition is true (non-zero)
    x = 10;
} else {
    x = x + 1;
}
while (n > 0) { n--; }   ||| test first; may run 0 times
do { n++; } while (n < 5); ||| run first, test after: always at least once
for (int i = 0; i < 5; i++) { sum += i; } ||| init; test; step
~~~

Differences from Java: there is no «boolean» by default (0 is false, anything else is true), no classes, no garbage collector, no bounds checking on arrays, and strings are arrays of «char».
`, checks: ['c1-6', 'c1-8'], alt: 'In C "true" is just "not zero". if (x) means "if x is not 0". Everything else about if/while/for reads the way it does in Java.' },
      { id: 'c1.main', title: 'main and its arguments', body: R`
~~~lines
int main(int argc, char* argv[])   ||| argc = argument COUNT, argv = array of argument STRINGS
{
    if (argc != 3) {               ||| ./prog in.txt out.txt → argc is 3 (program name + 2)
        fprintf(stderr, "Usage: %s IN OUT\n", argv[0]);  ||| argv[0] is the program name
        return 1;                  ||| non-zero = failure
    }
    printf("reading %s\n", argv[1]); ||| argv[1] is the first real argument
    return 0;
}
~~~

:::exam "What are the arguments to main? How can you check the arguments to main?" → argc and argv, check argc first.
`, checks: ['c1-3', 'c1-4'], alt: 'It is the C version of bash\'s $0 $1 $#: argv[0] is $0, argv[1] is $1, and argc is $# + 1.' }
    ] });

  // ---------------------------------------------------------------- c2
  topic('c2', { subject: 'c', title: 'Compiling: gcc, build stages, multi-file programs and make', weight: 1,
    pitfalls: ['«-o» names the output with the very NEXT word.', 'Never list .h files on the gcc command line.', '"undefined reference" is a LINKER error: a .c file is missing.'],
    concepts: [
      { id: 'c2.gcc', title: 'The gcc command', body: R`
~~~linesbash
gcc program.c                               ||| simplest build; output is named a.out
./a.out                                     ||| run it
gcc -Wall -Wextra -g -o run_me program.c    ||| the course's usual command
~~~

- «-Wall -Wextra» turn on warnings (they catch real bugs).
- «-g» adds **debugging symbols** so gdb and Valgrind can show line numbers.
- «-o NAME» names the output file. It takes the **very next word**.
- «-c» compiles to an object file (.o) without linking.

:::exam «gcc -Wall -Wextra program.c -o -g run_me» names the output «-g» and then fails because it treats «run_me» as an input file that does not exist.
`, checks: ['c2-5', 'gen:gccOut', 'c2-9'], alt: '-o is a label maker: whatever word you hand it next becomes the name on the box, even if that word looks like an option.' },
      { id: 'c2.stages', title: 'Four stages of a build', body: R`
gcc runs four tools in order:

~~~text
program.c ──preprocessor──▶ expanded C ──compiler──▶ program.s (assembly)
          ──assembler──▶ program.o (machine code) ──linker──▶ executable
~~~

1. **Preprocessor**: handles lines starting with «#»: pastes «#include» files in and replaces «#define» macros.
2. **Compiler**: translates C into assembly.
3. **Assembler**: translates assembly into machine code (an object file).
4. **Linker**: joins object files and libraries into one executable and connects calls to their definitions.

:::exam One question asked which step expands macros and handles #include: the preprocessor. Another question asks what the linker does: combines .o files and resolves functions defined in another file.
`, checks: ['c2-1', 'c2-2', 'c2-3'], alt: 'A factory line: (1) gather all the parts lists (#include), (2) translate the design into assembly language, (3) stamp it into machine code parts (.o), (4) bolt the parts together (link) into the finished product.' },
      { id: 'c2.link', title: 'Multi-file programs and linker errors', body: R`
Bigger programs are split: a **header** (.h) holds declarations, a .c file holds the code.

~~~lines
// help.h
void help();                       ||| a promise: "a function called help exists"
// help.c
#include "help.h"                  ||| quotes: look in this project first
#include <stdio.h>                 ||| angle brackets: system headers
void help() { printf("Help!\n"); } ||| the definition: the actual code
// main.c
#include "help.h"
int main() { help(); return 0; }   ||| main only needs the promise to compile
~~~

~~~bash
gcc -Wall -Wextra -g -o help main.c help.c
~~~

:::warn building with only «main.c» gives «undefined reference to 'help'». The fix is to add «help.c»: every .c file must be on the command line. Do NOT add .h files.
`, checks: ['c2-4', 'c2-6'], alt: 'The header is a phone book entry: it lets main.c dial the number. The .c file is the person who answers. If you leave help.c out of the build the number rings and nobody picks up: "undefined reference".' },
      { id: 'c2.make', title: 'Makefiles', body: R`
A **Makefile** lists how to build each file and what it depends on. «make» rebuilds only what changed.

~~~lines
app: main.o list.o                ||| target «app» depends on two object files
	gcc -Wall -g -o app main.o list.o   ||| the command (MUST start with a TAB)
main.o: main.c list.h             ||| main.o needs rebuilding when main.c or list.h changes
	gcc -Wall -g -c main.c
clean:                            ||| a target with no file: run with «make clean»
	rm -f app *.o
~~~

Run «make» (builds the first target) or «make clean».

:::key The benefit over a bash script: make compares file timestamps and only runs the commands whose inputs changed.
`, checks: ['c2-7', 'c2-8'], alt: 'A Makefile is a to-do list with "only if needed" written next to each item. make checks dates: if the ingredient is newer than the dish, cook it again; otherwise skip.' }
    ] });

  // ---------------------------------------------------------------- c3
  topic('c3', { subject: 'c', title: 'Input and output: printf, scanf and files', weight: 1,
    pitfalls: ['scanf needs «&» for ints and doubles, but not for a char array.', 'Use «%lf» to READ a double; «%f» is for float.', 'Always check that fopen did not return NULL.'],
    concepts: [
      { id: 'c3.streams', title: 'Streams', body: R`
C thinks of data flowing in and out of a program as **streams** (Advanced organizer Q1). Three are open when the program starts:

- «stdin»: input, attached to the keyboard
- «stdout»: normal output, the terminal
- «stderr»: error output, also the terminal

~~~lines
printf("hi\n");               ||| formatted output to stdout
fprintf(stderr, "error!\n");  ||| formatted output to stderr
puts("hi");                   ||| prints ONLY a string, plus a newline
~~~
`, checks: ['c3-1', 'c3-9'], alt: 'Streams are pipes. Your program has one pipe coming in (stdin) and two going out: one for normal messages (stdout) and one for complaints (stderr). Bash can redirect each pipe separately.' },
      { id: 'c3.format', title: 'printf format specifiers', body: R`
~~~lines
int count = 25;
double price = 12.3456;
char grade = 'A';
char name[] = "Alice";
printf("Count: %d\n", count);       ||| %d int
printf("Price: %.2f\n", price);     ||| %.2f two digits after the point → 12.35
printf("Grade: %c\n", grade);       ||| %c one char
printf("Name: %s\n", name);         ||| %s string
printf("[%10d]\n", count);          ||| width 10, right aligned: [        25]
printf("%ld %lu %x\n", 5L, 5UL, 255); ||| long, unsigned long, hex (ff)
~~~

:::warn The specifier must match the type. Printing a double with %d prints nonsense.
`, checks: ['gen:fmtSpec', 'c3-11'], alt: 'Each % in the format string is a placeholder with a label saying what kind of value goes there. printf fills placeholders left to right with the arguments after the string.' },
      { id: 'c3.scanf', title: 'scanf and why it needs &', body: R`
«scanf» **reads** formatted input. It must store into your variables, so you give it their **addresses**:

~~~lines
char name[30];
int count;
double total_price;
scanf("%s %d %lf", name, &count, &total_price);   ||| Classwork 4 Q3
~~~

- «&count» = "the address of count", so scanf can write into it.
- «name» has no «&»: an array name already means the address of its first element.
- «%lf» for double in scanf («%f» would write only 4 bytes, the size of a float).
- «%s» stops at whitespace. To read up to a delimiter use a scanset: «%[^,]» reads everything that is not a comma.

:::exam This line loses points: «scanf("%s %d %.2f", name, count, total_price)»: no precision in scanf, %lf for doubles, & on count and total_price.
`, checks: ['c3-2', 'c3-3'], alt: 'printf needs values ("what to print"), scanf needs locations ("where to put what you read"). That is pass-by-pointer: you hand over an address so the function can write into your variable.' },
      { id: 'c3.files', title: 'Reading and writing files', body: R`
~~~lines
FILE *in = fopen("input.txt", "r");    ||| open for reading; FILE* is a handle to the stream
if (in == NULL) {                      ||| fopen returns NULL if it fails (missing file…)
    fprintf(stderr, "cannot open\n");
    return 1;
}
FILE *out = fopen("output.txt", "w");  ||| "w" creates or ERASES; "a" appends
int a, b; char word[20]; char c;
while (fscanf(in, "%d %d %[^,],%c\n", &a, &b, word, &c) == 4) {  ||| fscanf returns how many items it read
    fprintf(out, "%s %d\n", word, a + b);
}
char line[100];
fgets(line, 100, stdin);               ||| reads a whole line, spaces included, keeps the \n
fclose(in);                            ||| always close what you open
fclose(out);
~~~

:::warn opening a file with "r" and then writing to it is a mode error, and there was no NULL check.
`, checks: ['c3-4', 'c3-5', 'c3-6', 'c3-7', 'c3-10'], alt: 'fopen is checking out a book: you say which book and whether you will read it ("r") or write in it ("w"/"a"). You get a library card (the FILE*) back, or NULL if the book is not there. fclose returns it.' }
    ] });

  // ---------------------------------------------------------------- c4
  topic('c4', { subject: 'c', title: 'Functions and pass-by-pointer', weight: 1.2,
    pitfalls: ['Call a function only after its prototype or definition.', 'C passes copies: use a pointer parameter to change the caller\'s variable.', 'To pass an int to a pointer parameter, write «&x».'],
    concepts: [
      { id: 'c4.decl', title: 'Declarations, definitions and prototypes', body: R`
~~~lines
int total(int* arr, int size);   ||| DECLARATION (prototype): name, return type, parameter types; ends in ;
int main() {
    int nums[] = {4, 5, 6};
    total(nums, 3);              ||| CALL: the compiler checks it against the prototype
    return 0;
}
int total(int* arr, int size) {  ||| DEFINITION: the header plus the body
    int sum = 0;
    for (int i = 0; i < size; i++) sum = sum + arr[i];
    return sum;
}
~~~

The compiler reads the file once from top to bottom. A call needs a declaration *above* it. A definition placed above the call also counts as a declaration.

:::exam the function was defined after main with no prototype, so the call was checked against nothing. The fix is a prototype above main.
`, checks: ['c4-1', 'c4-2'], alt: 'A prototype is a reservation: "a table for total, taking an int* and an int, will be ready". The call can be seated as long as the reservation was made before it arrived.' },
      { id: 'c4.value', title: 'Pass-by-value', body: R`
By default C passes **copies** of arguments.

~~~lines
void bump(int n) {   ||| n is a NEW variable holding a copy of the argument
    n = n + 10;      ||| changes the copy only
}
int main() {
    int a = 5;
    bump(a);         ||| copies 5 into n
    printf("%d\n", a); ||| still 5
}
~~~
`, checks: ['c4-5'], alt: 'Calling bump(a) is like giving a photocopy of a page. bump can scribble on its copy all it wants; your original is untouched.' },
      { id: 'c4.ptrparam', title: 'Pass-by-pointer: letting a function change your variables', body: R`
To let a function change the caller's variable, pass its **address** and use a **pointer parameter**:

~~~lines
void update(char* c, long* n) {  ||| parameters are pointers
    *c = 'y';                    ||| *c means "the char at that address": the caller's c
    *n = *n + 1;
}
int main() {
    char c = 'x';
    long n = 100;
    update(&c, &n);              ||| & gives the addresses
    printf("Now: %c and %ld\n", c, n);  ||| Now: y and 101
}
~~~

The swap function:

~~~lines
void swap(int* a, int* b) {
    int temp = *a;   ||| save the value a points to
    *a = *b;         ||| copy b's value into a's target
    *b = temp;       ||| put the saved value into b's target
}
~~~

:::warn «int* temp = a; a = b; b = temp;» only swaps the local pointer copies; the caller's ints do not change.
`, checks: ['c4-3', 'c4-4', 'c4-6'], alt: 'A pointer parameter is a forwarding address. Whatever the function writes "to *p" is delivered to the caller\'s variable, because p holds where that variable lives.' },
      { id: 'c4.headers', title: 'Headers', body: R`
Put prototypes (and shared struct definitions) in a header, and «#include» it in every .c file that uses them.

~~~lines
// list.h
#ifndef LIST_H                   ||| include guard: avoids pasting the header twice
#define LIST_H
int list_sum(int* arr, int n);
#endif
~~~

«#include "list.h"» searches your project directory first; «#include <stdio.h>» searches system directories.
`, checks: ['c4-7'], alt: 'The header is the menu; the .c file is the kitchen. Every file that orders includes the menu; only one file actually cooks.' }
    ] });

  // ---------------------------------------------------------------- c5
  topic('c5', { subject: 'c', title: 'Pointers and arrays', weight: 1.6,
    pitfalls: ['«p» is an address; «*p» is the value there.', '«p + 1» moves one ELEMENT, not one byte.', 'Never return a pointer to a local array.'],
    concepts: [
      { id: 'c5.basics', title: 'Addresses and pointers', body: R`
Every variable lives at an **address** in memory, a number like «0x7ffe5c». A **pointer** is a variable that stores an address.

~~~lines
int x = 5;        ||| a box named x holding 5, at some address
int *p = &x;      ||| & = "address of". p holds x's address. «int *» = "pointer to int"
printf("%p\n", (void*)p);  ||| prints the address
printf("%d\n", *p); ||| * = "the value at": prints 5 (called dereferencing)
*p = 9;           ||| write through the pointer: x is now 9
int *q = NULL;    ||| NULL = points to nothing. *q would crash (segfault)
~~~

:::key «p» is an address. «*p» is the value at that address. «&x» is the address of x.

:::warn The «*» in a declaration («int *p») means "p is a pointer". The «*» in an expression («*p = 9») means "go to the address". Same symbol, two jobs.
`, checks: ['c5-1', 'c5-2', 'c5-3'], alt: 'Memory is a long street of numbered houses. x is a house with 5 inside. &x is its house number. p is a sticky note with that number written on it. *p means "go to the house written on the note and look inside".' },
      { id: 'c5.arith', title: 'Arrays and pointer arithmetic', body: R`
An array is a row of elements next to each other in memory. The array name stands for the address of element 0.

~~~lines
int nums[] = {10, 20, 30, 40};   ||| 4 ints, 4 bytes each, side by side
int* p = nums;                   ||| same as p = &nums[0]
p++;                             ||| moves ONE ELEMENT (4 bytes for int), now at nums[1]
printf("%d %d\n", *p, nums[0]); ||| 20 10
*(nums + 2) = 99;                ||| identical to nums[2] = 99
~~~

:::key «arr[i]» is defined as «*(arr + i)». C scales «+ i» by the element size for you.

:::exam set element i to 8 two ways: «array[i] = 8;» and «*(array + i) = 8;».

:::warn when a loop walks with «arr++», it must not ALSO add «i». Use one or the other.
`, checks: ['gen:ptrArith', 'gen:arrNoBracket', 'c5-7', 'c5-4'], alt: 'A pointer is your finger on a row of lockers. p++ slides your finger to the next locker, whatever its width. *(p + 2) means "look two lockers further along".' },
      { id: 'c5.params', title: 'Arrays passed to functions', body: R`
When you pass an array to a function, only the address of element 0 is passed. The function cannot tell the length, so you pass the size separately.

~~~lines
int arr_max(int arr[], int size) {   ||| «int arr[]» here means exactly «int* arr»
    int max = arr[0];
    for (int i = 0; i < size; i++)   ||| uses the size you passed in
        if (arr[i] > max) max = arr[i];
    return max;
}
~~~

:::warn Inside the function «sizeof(arr)» is 8 (the size of a pointer), not the size of the array.

:::term **Automatic (in this course: "static") array**: a fixed-size array declared inside a function, like «int arr[10];». It lives on the stack, has indeterminate values until set, and is destroyed when the function returns.
`, checks: ['c5-6'], alt: 'Passing an array is like giving someone the address of a street of lockers but not saying how many lockers there are. They have to be told the count separately.' },
      { id: 'c5.return', title: 'Getting arrays back from functions', body: R`
~~~lines
void fill(int out[], int n) {     ||| OK: the caller owns the array, the function fills it
    for (int i = 0; i < n; i++) out[i] = i;
}
int* make(int n) {                ||| OK: heap memory lives until free
    int* a = malloc(n * sizeof(int));
    return a;
}
int* broken(void) {
    int local[5] = {1,2,3,4,5};   ||| automatic array on the stack
    return local;                 ||| WRONG: local dies when broken returns (dangling pointer)
}
~~~

:::exam passing the array in and returning a pointer to a dynamically allocated array were accepted; returning a fixed-size local array is not.
`, checks: ['c5-5', 'c5-8'], alt: 'A function\'s stack frame is a hotel room that is cleaned the moment it checks out. Leaving your array there and handing back its room number does not work: the next guest gets the room.' }
    ] });

  // ---------------------------------------------------------------- c6
  topic('c6', { subject: 'c', title: 'C strings', weight: 1.2,
    pitfalls: ["Every string needs one extra byte for '\\0'.", "The digit '0' is not the terminator '\\0'.", 'Compare strings with strcmp, never ==.'],
    concepts: [
      { id: 'c6.term', title: 'What a C string is', body: R`
A C string is an array of «char» that ends with the **null terminator** «'\0'» (a byte with value 0). Nothing stores its length; functions count until they reach «'\0'».

~~~lines
char word[] = "hokie";     ||| 6 bytes: h o k i e \0
printf("%lu\n", sizeof(word));   ||| 6: the whole array, terminator included
printf("%lu\n", strlen(word));   ||| 5: letters before the \0
char s[] = "cat0dog";      ||| the DIGIT 0 is a normal character: strlen is 7
char t[] = "cat\0dog";     ||| an early \0 ends the string: strlen is 3
char *lit = "hello";       ||| pointer to a read-only literal: do not modify it
~~~

:::warn NOT all arrays need an extra index for the null terminator, only strings do. An int array has no terminator.
`, checks: ['c6-1', 'c6-2', 'gen:strlenLit', 'c6-8'], alt: "A C string is a row of letter tiles with a STOP tile at the end. Every string function walks the tiles until it steps on STOP. If STOP is missing, it keeps walking into memory that is not yours." },
      { id: 'c6.funcs', title: 'string.h functions and writing your own', body: R`
~~~lines
strlen(s)          ||| number of chars before '\0'
strcpy(dst, src)   ||| copy src (with its '\0') into dst. dst must have room!
strcat(dst, src)   ||| append src to the end of dst
strcmp(a, b)       ||| 0 if equal, <0 if a comes first, >0 if b comes first
~~~

Writing «my_strcat» without string.h:

~~~lines
char* my_strcat(char* destination, const char* source) {
    char* start = destination;           ||| remember where dst starts (we return it)
    while (*destination != '\0')         ||| walk to the end of dst
        destination++;
    while (*source != '\0') {            ||| copy each char of src
        *destination = *source;
        destination++;
        source++;
    }
    *destination = '\0';                 ||| terminate the new, longer string
    return start;
}
~~~
`, checks: ['c6-5', 'gen:callocStr'], alt: 'Every string function is a walk with two fingers: one on the source tiles, one on the destination tiles. Copy a tile, move both fingers, stop at STOP, and put a new STOP at the end.' },
      { id: 'c6.danger', title: 'Why C strings are dangerous; comparing strings', body: R`
strcpy and strcat never check how big the destination is. Copying "hello world" into «char buf[5]» writes past the end and corrupts other memory (a **buffer overflow**).

~~~lines
if (a == b)              ||| WRONG: compares two addresses
if (strcmp(a, b) == 0)   ||| right: compares the characters
~~~

Creating a string dynamically:

~~~lines
char* copy = malloc(strlen(original) + 1);  ||| + 1 for '\0'
strcpy(copy, original);
char *catdog = calloc(7, sizeof(char));     ||| 6 letters + 1
~~~
`, checks: ['c6-3', 'c6-4', 'gen:callocStr'], alt: 'C hands you a box and trusts you completely. If you pour in more letters than fit, they spill into whatever box is next door.' }
    ] });

  // ---------------------------------------------------------------- c7
  topic('c7', { subject: 'c', title: 'Dynamic memory: malloc, calloc, realloc, free', weight: 1.6,
    pitfalls: ['malloc takes ONE argument (bytes); calloc takes two.', 'free does not set your pointer to NULL.', 'Free the inside of a struct before the struct itself.'],
    concepts: [
      { id: 'c7.alloc', title: 'Stack vs heap, malloc and calloc', body: R`
Local variables live on the **stack** and disappear when their function returns. Memory you request with malloc lives on the **heap** and stays until you «free» it.

~~~lines
#include <stdlib.h>                         ||| malloc, calloc, realloc, free
int* arr = malloc(n * sizeof(int));         ||| n ints, NOT initialised. One argument: total bytes
if (arr == NULL) { return NULL; }           ||| malloc returns NULL when it fails
int* zeros = calloc(n, sizeof(int));        ||| two arguments: count, size. Memory is zeroed
arr[0] = 7;                                 ||| use it like an array
free(arr);                                  ||| give it back
free(zeros);
~~~

:::warn Common mistakes: «malloc(n, sizeof(int))» is wrong (two args), and freeing the array right before returning it is wrong (the caller gets freed memory).
`, checks: ['c7-1', 'c7-2', 'gen:callocStr'], alt: 'The stack is a whiteboard each function wipes when it leaves. The heap is a storage unit you rent: it is yours until you hand back the key with free, even after the function that rented it has returned.' },
      { id: 'c7.free', title: 'free, dangling pointers and use-after-free', body: R`
~~~lines
int* p = malloc(5 * sizeof(int));
p[0] = 1;
free(p);               ||| the block is returned to the heap…
printf("%d\n", p[0]);  ||| …but p still holds the old address: use-after-free
p = NULL;              ||| good habit: now any use crashes clearly instead of silently
~~~

:::key «free» does not change the pointer variable and does not erase the memory. It only tells the heap "this block may be reused".
`, checks: ['c7-3', 'c7-7'], alt: 'free is checking out of a hotel. Your key card still has the room number printed on it, but walking in now is trespassing, and the room may already have a new guest.' },
      { id: 'c7.realloc', title: 'Growing an array with realloc', body: R`
~~~lines
int* data = malloc(4 * sizeof(int));
int* tmp = realloc(data, 8 * sizeof(int));  ||| ask for a bigger block
if (tmp != NULL) {                          ||| on failure realloc returns NULL and data is still valid
    data = tmp;                             ||| it may have MOVED: always use the returned pointer
}
~~~

- If realloc has to move the block, it copies the old data and frees the old block.
- «realloc(NULL, n)» acts like «malloc(n)», so it CAN be the first allocation.
- It only works on heap blocks.
`, checks: ['c7-4', 'c7-10'], alt: 'realloc is asking the storage company for a bigger unit. If there is room next door they knock down a wall; if not, they move your stuff to a bigger unit and close the old one. Either way, use the address they give you back.' },
      { id: 'c7.leak', title: 'Memory leaks', body: R`
A **memory leak** is heap memory you never free. Every malloc/calloc needs exactly one free.

~~~lines
struct String { char* string; uint32_t length; };   ||| 16 bytes on our machine
struct String* s = malloc(sizeof(struct String));   ||| allocation 1
s->string = calloc(strlen(word) + 1, sizeof(char)); ||| allocation 2, owned by the struct
free(s->string);                                    ||| free the inside FIRST
free(s);                                            ||| then the struct
~~~

:::exam three create_string calls freed only the structs. Valgrind showed 18 bytes in 3 blocks still in use: the letters and '\0' of "Senger" (7), "Cao" (4) and "CS2505" (7).
`, checks: ['c7-5', 'gen:leakBytes'], alt: 'Count allocations like borrowed books: 6 checkouts and 3 returns means 3 books are still out. The struct contains a pointer to another book; returning the struct does not return the book it points to.' },
      { id: 'c7.valgrind', title: 'Running Valgrind', body: R`
~~~bash
gcc -Wall -Wextra -g -o analyze analyze.c
valgrind --leak-check=full ./analyze input.csv 10
~~~

Valgrind's options go before your program; your program's arguments go after it. Reading the end of a report:

~~~text
==2912== in use at exit: 40 bytes in 1 blocks
==2912== total heap usage: 4 allocs, 3 frees, 4,168 bytes allocated
==2912== 40 bytes in 1 blocks are definitely lost in loss record 1 of 1
==2912==    at 0x484D953: calloc (in vgpreload_memcheck-amd64-linux.so)
==2912==    by 0x1091D1: main (leak.c:6)
~~~

That means: a 40-byte calloc made at leak.c line 6 in main was never freed.
`, checks: ['c7-6', 'c14-9'], alt: 'Valgrind is an auditor that watches every allocation and free. At the end it lists what you still owe ("definitely lost") and exactly which line borrowed it.' }
    ] });

  // ---------------------------------------------------------------- c8
  topic('c8', { subject: 'c', title: 'Structs', weight: 1,
    pitfalls: ['A struct variable uses «.», a pointer to a struct uses «->».', '«*ptr.field» is wrong; write «(*ptr).field».', 'Do not forget the «;» after the struct\'s closing brace.'],
    concepts: [
      { id: 'c8.declare', title: 'Declaring a struct', body: R`
A **struct** groups related pieces of data, possibly of different types, under one name.

~~~lines
struct ChessPiece {   ||| a new type called «struct ChessPiece»
    int x;            ||| each line is a member (field)
    int y;
    char label;       ||| one letter: 'K', 'Q', …
};                    ||| semicolon required!
struct ChessPiece king;          ||| a variable of that type
struct ChessPiece *ptr = &king;  ||| a pointer to one
~~~

In multi-file programs, put the struct declaration in a header so every .c file sees the same fields.
`, checks: ['c8-7', 'c8-6'], alt: 'A struct is a form with labelled blanks. Declaring the struct prints the blank form; each variable is one filled-in copy.' },
      { id: 'c8.access', title: 'Accessing members', body: R`
~~~lines
king.x = 4;            ||| variable → dot
ptr->y = 0;            ||| pointer → arrow
(*ptr).label = 'K';    ||| same as ptr->label: dereference first, then dot
~~~

:::warn «*ptr.label» is parsed as «*(ptr.label)», which does not compile: «.» binds tighter than «*».

:::exam «ptr->data = 5;» and «(*ptr).error = 0.08;».
`, checks: ['c8-1', 'c8-2', 'c8-3'], alt: 'The arrow -> is a shortcut that does two things: follow the pointer, then pick the field. Use it whenever what you have is an address.' },
      { id: 'c8.ops', title: 'What you can and cannot do with structs', body: R`
Allowed: assign a whole struct («a = b;» copies every field), pass and return structs, take their address, access members.

Not allowed: compare with «==», do arithmetic, print with one printf specifier.

:::warn When a struct holds a pointer, «a = b;» copies the POINTER, not what it points to: both structs now share the same memory.
`, checks: ['c8-5'], alt: 'C treats a struct like one big block of bytes: it can copy the block, but it has no idea how to compare or print it.' }
    ] });

  // ---------------------------------------------------------------- c9
  topic('c9', { subject: 'c', title: 'Identifier attributes: names, scope, lifetime and linkage', weight: 0.8,
    pitfalls: ['Identifiers cannot start with a digit or contain symbols other than _.', 'Scope is WHERE a name works; lifetime is HOW LONG it exists.', 'static on a global makes it private to its file.'],
    concepts: [
      { id: 'c9.names', title: 'Valid identifiers', body: R`
An **identifier** is a name you choose (variables, functions, types). Rules:

- only letters, digits and underscore «_»
- must not start with a digit
- must not be a keyword («int», «return», …)
- case matters: «Count» and «count» differ

Examples: «dave» ✓, «_dave» ✓, «s3nger» ✓, «3dave» ✗ (starts with a digit), «d&ve» ✗ (&), «senger!» ✗ (!).
`, checks: ['gen:validIdent'], alt: 'The compiler must be able to tell a name from a number or an operator at a glance. A leading digit looks like a number; & and ! look like operators.' },
      { id: 'c9.scope', title: 'Scope', body: R`
**Scope** is the part of the program where a name can be used.

~~~lines
int g = 1;                ||| file scope: usable anywhere below in this file
void f(int p) {           ||| p has block scope: the whole function body
    int x = 2;            ||| block scope: from here to the closing }
    for (int i = 0; i < 3; i++) { }   ||| i only exists inside the for
    // i is not visible here
}
~~~
`, checks: ['c9-1', 'c9-5'], alt: 'Scope is about visibility in the source text. A name declared inside { } is like a note pinned inside one room: you cannot read it from the hallway.' },
      { id: 'c9.lifetime', title: 'Lifetime (storage duration)', body: R`
**Lifetime** is how long the variable's memory exists while the program runs.

- **automatic**: locals and parameters; born when the block starts, gone when it ends (stack)
- **static**: globals and «static» locals; exist for the whole run, initialised once
- **dynamic** (allocated): from malloc until free (heap)

~~~lines
void tick(void) {
    static int calls = 0;   ||| initialised ONCE; keeps its value between calls
    calls++;
    printf("%d ", calls);   ||| 1 2 3 … across calls
}
~~~
`, checks: ['c9-2', 'c9-4'], alt: 'Scope = who can see it, lifetime = how long it exists. A static local is a secret diary: only its function can read it (small scope), but it is never thrown away (long lifetime).' },
      { id: 'c9.linkage', title: 'Linkage', body: R`
**Linkage** decides whether the same name in different files refers to the same thing.

- **external**: global variables and functions by default; other files can use them through a declaration («extern int count;» or a prototype)
- **internal**: «static» at file level; private to that file
- **none**: locals and parameters
`, checks: ['c9-3'], alt: 'Linkage is about the whole program, across files: an external name is listed in the shared phone book, an internal (static) one is an unlisted number only this file knows.' }
    ] });

  // ---------------------------------------------------------------- c10
  topic('c10', { subject: 'c', title: 'Numeric bases: binary, octal, decimal, hex', weight: 1.2,
    pitfalls: ['Group binary in fours starting from the RIGHT.', 'A=10 … F=15.', 'The left hex digit is worth 16, not 10.'],
    concepts: [
      { id: 'c10.basics', title: 'Positional number systems', body: R`
We use a **positional** number system: a digit's value depends on its place. In base 10 the places are 1, 10, 100, 1000…

~~~text
4317 = 4·10³ + 3·10² + 1·10¹ + 7·10⁰ = 4000 + 300 + 10 + 7
~~~

Any base works the same way. Computers use four bases most: **binary (2)**, **octal (8)**, **decimal (10)**, **hexadecimal (16)**. In C: «0b1011» (gcc extension) binary, «017» octal, «0x1F» hex.

~~~text
binary place values:  128  64  32  16   8   4   2   1
hex digits:  0 1 2 3 4 5 6 7 8 9 A(10) B(11) C(12) D(13) E(14) F(15)
~~~
`, checks: ['c10-3', 'c10-1'], alt: 'An odometer: when a place runs out of digits it rolls back to 0 and bumps the next place. In binary each place runs out after just 1, in hex after F.' },
      { id: 'c10.convert', title: 'Converting to and from decimal', body: R`
**Binary → decimal**: add the place values of the 1 bits.

~~~text
1011 0110 = 2⁷ + 2⁵ + 2⁴ + 2² + 2¹ = 128 + 32 + 16 + 4 + 2 = 182
~~~

**Decimal → binary**: divide by 2 repeatedly; the remainders read bottom-up are the bits.

~~~text
364 ÷ 2 = 182 r 0
182 ÷ 2 =  91 r 0
 91 ÷ 2 =  45 r 1
 45 ÷ 2 =  22 r 1
 22 ÷ 2 =  11 r 0
 11 ÷ 2 =   5 r 1
  5 ÷ 2 =   2 r 1
  2 ÷ 2 =   1 r 0
  1 ÷ 2 =   0 r 1      → read up: 1 0110 1100
~~~

**Hex → decimal**: «0xB7» = 11·16 + 7 = 183.
`, checks: ['gen:powers', 'gen:dec2bin', 'gen:hex2dec'], alt: 'Going to decimal is adding up coins: each 1 bit is a coin worth its place value. Going from decimal is making change: keep halving and note whether there was 1 left over.' },
      { id: 'c10.hex', title: 'Binary ↔ hex: groups of four', body: R`
One hex digit is exactly 4 bits (a **nibble**), so conversion is a lookup.

~~~text
0000 0   0001 1   0010 2   0011 3   0100 4   0101 5   0110 6   0111 7
1000 8   1001 9   1010 A   1011 B   1100 C   1101 D   1110 E   1111 F
~~~

~~~text
1101 0110 0011  →  D 6 3  →  0xD63
364 = 1 0110 1100 = 0001 0110 1100 → 0x16C   (pad on the LEFT)
~~~

:::warn Always group from the right and pad the leftmost group with 0s.
`, checks: ['gen:bin2hex', 'c10-2', 'gen:dec2hex'], alt: 'Hex is binary written in shorthand: every 4 bits get one symbol. Memorise the 16 rows above and conversion is copying.' }
    ] });

  // ---------------------------------------------------------------- c11
  topic('c11', { subject: 'c', title: "Data representation: signed, unsigned, two's complement, endianness", weight: 1.5,
    pitfalls: ['−k in 8 bits is 256 − k.', 'For int8_t, 0x80–0xFF are negative.', 'Our machine is little-endian: lowest address = least significant byte.'],
    concepts: [
      { id: 'c11.bits', title: 'Bits, bytes, signed and unsigned', body: R`
- **bit**: one 0 or 1
- **nibble**: half a byte, 4 bits, one hex digit
- **byte**: 8 bits, two hex digits

n bits give 2ⁿ patterns. **Unsigned** types use them all for non-negative values (0 to 2ⁿ−1). **Signed** types split them between negative and non-negative values (−2ⁿ⁻¹ to 2ⁿ⁻¹−1).

~~~text
uint8_t   0 … 255           int8_t / char   −128 … 127
uint16_t  0 … 65535         short           −32768 … 32767
int  (4 bytes) −2³¹ … 2³¹−1  long (8 bytes) −2⁶³ … 2⁶³−1
~~~
`, checks: ['c11-1', 'c11-5', 'gen:ranges'], alt: 'Same number of seats, different seating plan. Unsigned seats everyone from 0 up; signed puts half the people on the negative side.' },
      { id: 'c11.twos', title: "Two's complement: how negatives are stored", body: R`
Computers store negative integers in **two's complement**. The top bit has weight −2ⁿ⁻¹ (−128 for 8 bits), so a top bit of 1 means negative.

To write −45 in 8 bits:

~~~text
+45        = 0010 1101
flip bits  = 1101 0010
add 1      = 1101 0011 = 0xD3
check: 256 − 45 = 211 = 0xD3 ✓
~~~

To read a negative pattern, reverse it: «0xA9» = 1010 1001. Unsigned: 169. Signed: top bit is 1, so 169 − 256 = **−87**.

:::warn Setting only the top bit («0x80 | 45») is sign-magnitude, not two's complement.
`, checks: ['gen:neg2hex', 'c11-2', 'gen:hexSigned', 'gen:whichNeg'], alt: 'Think of a car odometer with 8 binary digits. Rolling back from 0 by one gives 1111 1111, so that pattern must mean −1. Rolling back 45 from 0 lands on 256 − 45.' },
      { id: 'c11.signed', title: 'The same bits read two ways', body: R`
The bits do not know whether they are signed. The **type** decides how they are read.

~~~lines
uint8_t c = -1;         ||| stores 1111 1111
printf("%d\n", c);      ||| 255: uint8_t reads the pattern as unsigned
int8_t d = 0xA1;        ||| stores 1010 0001
printf("%d\n", d);      ||| −95: int8_t reads it as signed
int s = -1; unsigned int u = 3;
if (s < u) ...          ||| FALSE: s is converted to unsigned (4294967295) first
~~~
`, checks: ['gen:uintNeg', 'gen:int8gt', 'gen:cmpSignedUnsigned'], alt: 'The bits are a word written in a language-neutral alphabet; the type is the language you read it in. "1111 1111" reads as 255 in Unsigned and −1 in Signed.' },
      { id: 'c11.overflow', title: 'Overflow', body: R`
**Overflow** happens when a result does not fit in the type; the extra bits are lost.

~~~lines
int8_t x = 127;      ||| 0111 1111, the largest int8_t
x = x + 1;           ||| 1000 0000 = −128: it wrapped around
uint8_t y = 255;
y = y + 1;           ||| 0000 0000 = 0
~~~

:::exam «for (int8_t i = 0; i < length; i++)» never reaches a length above 127, because i wraps from 127 to −128.
`, checks: ['c11-3'], alt: 'A clock face only has 12 numbers; one hour past 12 is 1 again. A byte only has 256 values; one past the largest wraps around to the smallest.' },
      { id: 'c11.endian', title: 'Endianness', body: R`
A multi-byte value has to be stored in several bytes of memory. **Endianness** is their order.

- **little-endian** (our x86-64): least significant byte at the lowest address
- **big-endian**: most significant byte at the lowest address

~~~lines
int x = 0x12345678;
uint8_t* ptr = (uint8_t*)&x;   ||| look at x one byte at a time
// memory, lowest address first:  78 56 34 12
printf("%x\n", *ptr);          ||| 78
printf("%x\n", ptr[3]);        ||| 12
~~~

:::warn Endianness changes the order of BYTES, never the order of bits inside a byte.
`, checks: ['c11-4', 'gen:endianByte'], alt: 'Little-endian writes the number "little end first", like writing a date as day/month/year. Read the hex number from the right, two digits at a time: that is the order in memory.' }
    ] });

  // ---------------------------------------------------------------- c12
  topic('c12', { subject: 'c', title: 'Bitwise operators', weight: 1.4,
    pitfalls: ['To clear bit k: «x & ~(1 << k)» (tilde, not caret).', 'Unsigned right shifts bring in 0s.', '! gives 0 or 1; ~ flips every bit.'],
    concepts: [
      { id: 'c12.ops', title: '&, |, ^, ~', body: R`
Bitwise operators work on each bit position separately.

~~~text
  0011 1100  (0x3C)          0011 1100           0011 1100
& 0000 1111  (0x0F)        | 0000 1111         ^ 0000 1111
= 0000 1100  (0x0C)        = 0011 1111 (0x3F)  = 0011 0011 (0x33)

~0000 1111 = 1111 0000
~~~

- «&» AND: 1 only if both are 1
- «|» OR: 1 if either is 1
- «^» XOR: 1 if they differ
- «~» NOT: flips every bit. «~x» equals «−x − 1».

:::warn «!» is logical NOT: «!5» is 0 and «!0» is 1. «~» is bitwise. Only «~» is always reversible: «~~x == x».
`, checks: ['c12-1', 'gen:bitop', 'gen:notVsBang', 'c12-6'], alt: 'Line the two numbers up like a column addition, but each column is decided on its own with no carrying: AND = "both", OR = "at least one", XOR = "exactly one".' },
      { id: 'c12.shift', title: 'Shifts', body: R`
~~~lines
uint8_t a = 0x84;     ||| 1000 0100
uint8_t b = a >> 2;   ||| 0010 0001 = 0x21: unsigned, 0s come in from the left
int c = 5 << 3;       ||| 40: each left shift multiplies by 2
int d = -8 >> 1;      ||| -4: signed right shift copies the sign bit (arithmetic shift)
uint8_t n = -42;      ||| 0xD6 = 1101 0110
n = n >> 3;           ||| 0001 1010 = 0x1A: n is unsigned, so 0s come in
~~~

:::key Left shift by k = multiply by 2ᵏ. Right shift by k = divide by 2ᵏ (rounding down). Signed values shift right arithmetically (sign copied); unsigned values logically (0 copied).
`, checks: ['c12-2', 'gen:shift', 'c12-3', 'gen:shiftNeg'], alt: 'Shifting is sliding the beads on an abacus row. Left: every bead is worth double. Right: half. For a signed negative number the empty spot is filled with a 1 so it stays negative.' },
      { id: 'c12.mask', title: 'Masks: set, clear, toggle a bit', body: R`
A **mask** is a value with 1s only in the positions you care about. «1 << k» has a 1 only at bit k (bit 0 is the least significant).

~~~lines
flags = flags | (1 << 2);    ||| SET bit 2
flags = flags & ~(1 << 2);   ||| CLEAR bit 2: ~ makes 1111 1011
flags = flags ^ (1 << 2);    ||| TOGGLE bit 2
if (flags & (1 << 2)) ...    ||| TEST bit 2
~~~

:::warn Watch out for «flag & ^(1<<2)» next to «flag & ~(1<<2)». The caret «^» is XOR; the tilde «~» is NOT.

Datalab tricks build big patterns from small constants: «0xffca3fff» = «~(0xD7 << 14)».
`, checks: ['gen:setClear'], alt: 'A mask is a stencil. OR paints 1s through the holes, AND with the inverted stencil erases through the holes, XOR flips whatever is under the holes.' },
      { id: 'c12.count', title: 'Putting it together', body: R`
Counting the 1 bits in a byte:

~~~lines
int number_of_ones(uint8_t byte) {
    int count = 0;
    for (int i = 0; i < 8; i++) {   ||| visit all 8 bits
        if (byte & 1) {             ||| test the lowest bit
            count++;
        }
        byte = byte >> 1;           ||| slide the next bit into position 0
    }
    return count;
}
~~~

One question combines everything: «int8_t y = x << 2;» lost bits, «(y >> 2) == x» was false, and the else branch printed a negative number.
`, checks: ['gen:int8shift', 'gen:shift'], alt: 'Check the bit at the door (byte & 1), then shuffle everyone one seat right (>> 1) so the next bit is at the door. Eight times and you have seen them all.' }
    ] });

  // ---------------------------------------------------------------- c13
  topic('c13', { subject: 'c', title: 'Advanced pointers: const, casting, pointer to pointer', weight: 1,
    pitfalls: ['const before * locks the target; const after * locks the pointer.', 'A cast changes how many bytes you read, not the bytes themselves.', 'To change a caller\'s pointer, pass a pointer to it («int **»).'],
    concepts: [
      { id: 'c13.const', title: 'const with pointers', body: R`
Read declarations **right to left**:

~~~lines
const int *p = &a;        ||| p is a pointer to a const int: *p = 5 is an error; p = &b is fine
int * const q = &a;       ||| q is a const pointer to int: *q = 5 is fine; q = &b is an error
const int * const r = &a; ||| all const: neither may change
~~~
`, checks: ['c13-1', 'c13-2'], alt: 'Two locks: one on the box (the target), one on the arrow pointing at it. const before the * locks the box; const after the * locks the arrow.' },
      { id: 'c13.cast', title: 'Pointer casting and blobs of memory', body: R`
A pointer's type decides how many bytes «*p» reads and how far «p + 1» moves. Casting lets you look at the same memory through a different-sized window.

~~~lines
int64_t x = 0xABCDEF9876543210;
int16_t* ptr = (int16_t*) &x;   ||| view x as four 2-byte pieces
// memory, low address first: 10 32 | 54 76 | 98 EF | CD AB
ptr++;                          ||| move 2 bytes: now at bytes 54 76 (value 0x7654)
*ptr = 0x8888;                  ||| overwrite those 2 bytes
printf("0x%lX\n", x);           ||| 0xABCDEF9888883210
~~~
`, checks: ['c13-3', 'gen:castWrite'], alt: 'The memory is a long strip of bytes. A uint8_t* is a one-byte magnifying glass; an int16_t* is a two-byte one. Moving the glass by one moves it by its own width.' },
      { id: 'c13.ptrptr', title: 'Changing a pointer inside a function', body: R`
~~~lines
void grow(int **list, int n) {           ||| a pointer to the caller's pointer
    *list = realloc(*list, n * sizeof(int)); ||| *list IS the caller's pointer variable
}
int *data = malloc(4 * sizeof(int));
grow(&data, 8);                          ||| pass the address of the pointer
~~~
`, checks: ['c13-4'], alt: 'Same rule as always: to change a variable, pass its address. The variable happens to be a pointer, so its address is a pointer to a pointer.' }
    ] });

  // ---------------------------------------------------------------- c14
  topic('c14', { subject: 'c', title: 'Debugging: gdb, Valgrind and segfaults', weight: 1,
    pitfalls: ['Compile with -g before using gdb or Valgrind.', '«next» steps over calls; «step» goes into them.', 'Valgrind\'s own options go BEFORE ./program.'],
    concepts: [
      { id: 'c14.gdb', title: 'gdb basics', body: R`
~~~linesbash
gcc -Wall -Wextra -g -o prog prog.c   ||| -g keeps the debugging symbols
gdb ./prog                            ||| start gdb on the executable
(gdb) break math_utils.c:22           ||| stop at a line (or: break funcname)
(gdb) run arg1 arg2                   ||| start the program with arguments
(gdb) next                            ||| run the current line, stepping OVER calls
(gdb) step                            ||| go INTO the function called on this line
(gdb) finish                          ||| run until the current function returns
(gdb) continue                        ||| run until the next breakpoint
(gdb) print x                         ||| show a variable; print/x x in hex; p $rax a register
(gdb) x/4dw &arr                      ||| examine memory: 4 decimal words starting at &arr
(gdb) bt                              ||| backtrace: the chain of calls (use after a crash)
(gdb) info registers                  ||| all registers
(gdb) nexti / stepi                   ||| one machine instruction at a time
~~~
`, checks: ['c14-1', 'c14-2', 'c14-3', 'c14-5', 'c14-6'], alt: 'gdb is a remote control for your program: pause (break), play (run/continue), frame by frame (next/step), and inspect anything on screen (print, x, bt).' },
      { id: 'c14.segfault', title: 'Segmentation faults', body: R`
A **segfault** is the operating system stopping your program because it touched memory it may not use.

Common causes: dereferencing NULL or an uninitialised pointer, going far past an array's end, using memory after free, writing to a string literal, infinite recursion (stack overflow).

To diagnose: run it in gdb, let it crash, then «bt» shows where. Or run Valgrind, which names the bad read/write and the line.
`, checks: ['c14-7', 'c14-4'], alt: 'Memory is divided into plots you own. A segfault is the guard catching you on someone else\'s plot; bt tells you which path you walked to get there.' },
      { id: 'c14.valgrind', title: 'Reading Valgrind errors', body: R`
- **Invalid read / Invalid write of size N**: reading or writing outside a heap block (often «i <= n») or after free.
- **definitely lost**: a leak; the "by" line shows where it was allocated.
- **Invalid free**: freeing twice or freeing non-heap memory.
- **Conditional jump depends on uninitialised value(s)**: using a variable before setting it.

:::exam a loop used «i <= n» (writes one past the end) and the array was never freed (leak).
`, checks: ['c14-8', 'c14-9'], alt: 'Valgrind sorts trouble into two piles: "you touched memory that is not yours" (invalid read/write/free) and "you kept memory you no longer use" (lost).' }
    ] });

  // ---------------------------------------------------------------- a1
  topic('a1', { subject: 'asm', title: 'x86-64 overview: registers and AT&T syntax', weight: 1,
    pitfalls: ['AT&T order is SOURCE, DESTINATION.', 'Suffix sizes are in BYTES: b 1, w 2, l 4, q 8.', '%eax is the low half of %rax, not a separate register.'],
    concepts: [
      { id: 'a1.cpu', title: 'What assembly is', body: R`
The CPU only runs **machine code**. **Assembly** is a readable spelling of those instructions; «gcc -S prog.c» shows you the assembly the compiler made.

Our machines are **x86-64**: a family designed by Intel starting with the **8086** (the 64-bit extension came from AMD). The processor has an **ALU** (does arithmetic and logic), a **control unit** (fetches and decodes instructions) and **registers** (tiny, very fast storage inside the CPU).

Each step: read the instruction at the address in «%rip», do it, move on.
`, checks: ['a1-2', 'a1-6'], alt: 'Registers are the CPU\'s hands: it can only work on what it holds. Memory is the table behind it: much bigger, but every trip there costs time.' },
      { id: 'a1.regs', title: 'Registers', body: R`
x86-64 has 16 general registers of 64 bits. Smaller names refer to the low part of the same register:

~~~text
64-bit  32-bit  16-bit  8-bit       role
%rax    %eax    %ax     %al         return value
%rdi    %edi    %di     %dil        1st argument
%rsi    %esi    %si     %sil        2nd argument
%rdx    %edx    %dx     %dl         3rd argument
%rcx    %ecx    %cx     %cl         4th argument
%r8     %r8d    %r8w    %r8b        5th argument
%r9     %r9d    %r9w    %r9b        6th argument
%rsp                                stack pointer (top of the stack)
%rbp                                base pointer (bottom of the current frame)
%rip                                instruction pointer (next instruction)
~~~

:::key «%rax», «%eax», «%ax», «%al» are one register seen at 64, 32, 16 and 8 bits.
`, checks: ['gen:regSize', 'a1-3'], alt: 'Nested boxes: %al is the smallest box, inside %ax, inside %eax, inside %rax. Writing into the small box changes the big one too.' },
      { id: 'a1.syntax', title: 'Reading AT&T syntax', body: R`
We use **AT&T** syntax (what gcc prints):

~~~linesasm
movl $5, %eax          ||| move the constant 5 into %eax. $ = immediate (constant)
movl %eax, -4(%rbp)    ||| store %eax into memory at address %rbp − 4
addl -4(%rbp), %eax    ||| %eax = %eax + (value in memory at %rbp − 4)
movq %rsp, %rbp        ||| copy %rsp INTO %rbp
~~~

- operand order: **source, destination** (the right operand changes)
- «%» register, «$» constant, «D(%reg)» memory at reg + D
- suffix = size: «b» 1 byte, «w» 2, «l» 4, «q» 8
- numbers: «$10» decimal, «$0xA» hex
`, checks: ['a1-1', 'gen:suffix', 'a1-4', 'a1-5'], alt: 'Read every instruction as a sentence: "move 5 into eax", "add the thing at rbp−4 to eax". The verb is first, the thing that changes is last.' }
    ] });

  // ---------------------------------------------------------------- a2
  topic('a2', { subject: 'asm', title: 'Moving data, arithmetic and lea', weight: 1.2,
    pitfalls: ['No instruction may have two memory operands.', 'lea computes an address but never reads memory.', 'The suffix must match the register size.'],
    concepts: [
      { id: 'a2.mov', title: 'mov', body: R`
~~~linesasm
movl $7, %eax          ||| constant → register
movl %eax, %ebx        ||| register → register
movl -4(%rbp), %eax    ||| memory → register (load)
movl %eax, -8(%rbp)    ||| register → memory (store)
movl $3, -8(%rbp)      ||| constant → memory
# movl -4(%rbp), -8(%rbp)   NOT allowed: two memory operands
~~~

:::warn The suffix must fit: «movq -4(%rbp), %edx» is a syntax error because «q» means 8 bytes but «%edx» is 4.
`, checks: ['a2-1', 'a2-5'], alt: 'mov is a copy-paste with one rule: at most one side may be memory. To copy memory to memory, go through a register (your hands).' },
      { id: 'a2.arith', title: 'Arithmetic and logic', body: R`
~~~linesasm
addl $5, %eax       ||| eax = eax + 5
subl $5, %eax       ||| eax = eax − 5   (destination − source)
imull $3, %eax      ||| eax = eax × 3
sall $2, %eax       ||| shift left 2 = ×4
sarl $1, %eax       ||| arithmetic right shift = ÷2 for signed values
shrl $1, %eax       ||| logical right shift (0s in) for unsigned values
andl $0xF, %eax     ||| bitwise AND
orl  %ebx, %eax     ||| bitwise OR
xorl %eax, %eax     ||| x ^ x = 0: sets eax to 0
notl %eax           ||| flip all bits
incl %eax / decl %eax / negl %eax   ||| +1, −1, negate
~~~
`, checks: ['a2-6', 'gen:asmArith', 'a2-2', 'a2-4', 'a2-7'], alt: 'Every arithmetic instruction is "destination op= source": addl $5, %eax is eax += 5. The C compound assignment is written backwards.' },
      { id: 'a2.lea', title: 'lea: computing addresses (and quick math)', body: R`
The general memory operand is «D(B, I, S)» = **D + B + I × S** (S is 1, 2, 4 or 8).

~~~linesasm
leaq -8(%rsp, %rax, 4), %rdx   ||| rdx = rsp − 8 + rax × 4 (just the number, no memory read)
movq -8(%rsp, %rax, 4), %rdx   ||| rdx = the 8 bytes STORED at that address
leaq (%rdi, %rdi, 2), %rax     ||| rax = rdi + rdi × 2 = 3 × rdi: lea used for math
~~~

:::exam «leaq -8(%rsp, %rax, 4), %rdx» with %rax = 3 and %rsp = 0x30 gives 0x30 − 8 + 12 = **0x34**.
`, checks: ['a3-3', 'gen:leaAddr', 'a2-3'], alt: 'lea is the assembly version of &: it works out where something is without going there. mov with the same operand actually goes there and picks it up.' }
    ] });

  // ---------------------------------------------------------------- a3
  topic('a3', { subject: 'asm', title: 'Pointers in assembly', weight: 1.2,
    pitfalls: ['(%rax) means "the memory at the address in %rax".', 'Assembly pointer arithmetic is in BYTES: a[3] of ints is +12.', 'An instruction only changes its destination.'],
    concepts: [
      { id: 'a3.lea', title: 'mov vs lea with a pointer', body: R`
~~~lines
int x = 25;
int *p = &x;     // %rax holds p
~~~

~~~linesasm
movl (%rax), %ebx   ||| go to the address in %rax and read 4 bytes: %ebx = 25 (= *p)
leal (%rax), %ebx   ||| compute the address only: %ebx = low 32 bits of &x (= p)
movl $11, (%rax)    ||| *p = 11
~~~
`, checks: ['gen:leaVsMov', 'gen:asmToC'], alt: 'Parentheses are the assembly asterisk. (%rax) = *rax. Without parentheses you are handling the address itself.' },
      { id: 'a3.deref', title: 'Following pointers step by step', body: R`
~~~lines
int x = 42;  int *p = &x;  int **q = &p;   // %rax holds q
~~~

~~~linesasm
movq (%rax), %rax    ||| %rax = *q = p (an address, 8 bytes: movq)
movl (%rax), %ebx    ||| %ebx = *p = 42 (an int, 4 bytes: movl)
~~~

:::warn «movq $0, -8(%rbp)», «movq -8(%rbp), %rax», «movl $10, (%rax)» writes to address 0 and segfaults.
`, checks: ['gen:memChain', 'a3-1', 'a3-2'], alt: 'Each (…) is one hop along a chain of sticky notes. q is a note with the address of p\'s note; one hop gets p, a second hop gets 42.' },
      { id: 'a3.arith', title: 'Arrays and addresses in bytes', body: R`
In assembly you must do the scaling yourself.

~~~linesasm
addq $12, %rax                ||| a is int[]: move from a[0] to a[3] (3 × 4 bytes)
movl (%rax), %ebx             ||| load a[3]
movl (%rdi,%rsi,4), %eax      ||| eax = arr[i] when %rdi = arr and %rsi = i (ints)
leaq 8(%rax), %rbx            ||| doubles: 8 bytes = one element → &array[1]
~~~
`, checks: ['gen:ptrAdvance', 'gen:leaIndex', 'a3-4'], alt: 'C counts lockers, assembly counts inches. To reach the third locker in assembly you multiply by the locker width yourself.' }
    ] });

  // ---------------------------------------------------------------- a4
  topic('a4', { subject: 'asm', title: 'Control flow: cmp, jumps, if/else and loops', weight: 1.5,
    pitfalls: ['The jump after cmp tests the OPPOSITE of the if condition.', 'cmpl S, D compares D with S: «cmpl $12, -4(%rbp)» then «jle» means x <= 12.', 'Signed: jl/jg. Unsigned: jb/ja.'],
    concepts: [
      { id: 'a4.basics', title: 'cmp and the jump family', body: R`
A **control structure** decides what runs next. In assembly that is a compare plus a jump.

~~~linesasm
cmpl $12, -4(%rbp)   ||| compute (x − 12) and set flags; nothing else changes
jle .L2              ||| jump to .L2 if x <= 12 (signed)
jmp .L3              ||| always jump
~~~

~~~text
je  ==   jne  !=
jl  <    jle  <=    jg  >    jge  >=      (signed)
jb  <    jbe  <=    ja  >    jae  >=      (unsigned: below / above)
~~~

:::key «cmpl S, D» sets flags for **D − S**, so the jump reads as "D (op) S": «cmpl $12, %eax; jg» = "jump if eax > 12".
`, checks: ['a4-1', 'a4-3', 'a4-2', 'gen:jumpFor'], alt: 'cmp is a question asked silently; the flags remember the answer. The jump right after reads the answer and decides whether to leap.' },
      { id: 'a4.if', title: 'if and if-else', body: R`
~~~lines
if (x != 2) { x++; }
x += 4;
~~~

~~~linesasm
cmpl $2, -4(%rbp)    ||| compare x with 2
je .L2               ||| OPPOSITE of != : if x == 2, skip the body
addl $1, -4(%rbp)    ||| body: x++
.L2:
addl $4, -4(%rbp)    ||| always runs: x += 4
~~~

An **if-else** adds a «jmp» at the end of the if-part to skip over the else-part:

~~~linesasm
cmpl $12, -4(%rbp)
jle .L2              ||| not (x > 12) → go to else
...if part...
jmp .L3              ||| skip the else
.L2:
...else part...
.L3:
~~~

:::exam "the assembly code tests the opposite condition", and if-jumps go DOWN (forward).
`, checks: ['a4-4', 'gen:ifAsm'], alt: 'The body sits right under the cmp, so falling through means "run it". The jump is the escape hatch, taken exactly when the condition is false.' },
      { id: 'a4.loops', title: 'Loops', body: R`
A loop needs a **backward** jump. gcc writes a while loop like this:

~~~linesasm
    jmp .L2              ||| first jump DOWN to the test
.L3:
    addl $1, -4(%rbp)    ||| body: a++
.L2:
    movl -4(%rbp), %eax
    cmpl -8(%rbp), %eax  ||| compare a with b
    jl .L3               ||| a < b → jump UP and repeat (here the jump uses the SAME condition)
~~~

With a = 6, b = 8 the body runs **2** times.

- while: «jmp» down to the test first, then a backward conditional jump
- do-while: body first, then the test with a backward jump (no initial jmp)
- for: like while, with the increment at the end of the body
`, checks: ['a4-5', 'gen:loopCount', 'gen:ctrlShape'], alt: 'Follow the arrows: a jump that points up is a loop. If the very first thing is a jump down to the test, it is a while (test first). If not, the body runs before any test: do-while.' }
    ] });

  // ---------------------------------------------------------------- a5
  topic('a5', { subject: 'asm', title: 'The stack and function calls', weight: 1.6,
    pitfalls: ['call pushes the RETURN ADDRESS, not %rbp.', 'Every push (and call) subtracts 8 from %rsp.', 'The 7th argument and beyond go on the stack.'],
    concepts: [
      { id: 'a5.push', title: 'push and pop', body: R`
The stack lives in memory and grows **down** (toward lower addresses). «%rsp» points at the top item.

~~~linesasm
pushq %rbp     ||| = subq $8, %rsp  then  movq %rbp, (%rsp)
popq %rbx      ||| = movq (%rsp), %rbx  then  addq $8, %rsp
~~~
`, checks: ['a5-1', 'a5-2', 'gen:pushPop'], alt: 'A stack of plates hanging from the ceiling: adding a plate moves the bottom edge DOWN (lower address); taking one off moves it back up.' },
      { id: 'a5.call', title: 'call, the prologue, leave and ret', body: R`
~~~linesasm
call func            ||| push the return address (the next instruction), then jump to func
func:
pushq %rbp           ||| save the caller's base pointer
movq %rsp, %rbp      ||| my frame starts here
subq $16, %rsp       ||| make room for local variables
movl %edi, -4(%rbp)  ||| save the 1st argument in a local slot
...
movl -4(%rbp), %eax  ||| return value goes in %eax
leave                ||| = movq %rbp, %rsp ; popq %rbp   (tear down my frame)
ret                  ||| pop the return address into %rip: back to the caller
~~~

:::exam «call» pushes the **return address**, the address of the instruction after the call (the current %rip).
`, checks: ['a5-3', 'a5-4', 'a5-5'], alt: 'Visiting a friend: call writes your home address on a note and leaves it at the door (the return address). pushq %rbp is the friend noting which room they came from. leave + ret clean up and read the note to get home.' },
      { id: 'a5.conv', title: 'Passing arguments and returning values', body: R`
Arguments go in registers, in order: **%rdi, %rsi, %rdx, %rcx, %r8, %r9** (32-bit: %edi, %esi, %edx, %ecx, %r8d, %r9d). More than six: the rest go on the stack. The return value is left in **%rax / %eax**.

~~~linesasm
movl $7, %esi        ||| second argument
movl $5, %edi        ||| first argument
call func            ||| func(5, 7)
movl %eax, -4(%rbp)  ||| store the returned value
~~~

To count a function's parameters, count which argument registers its prologue saves.
`, checks: ['a5-6', 'gen:paramReg', 'gen:countParams', 'a5-7'], alt: '"Diane\'s silk dress costs $89": di, si, dx, cx, 8, 9.' },
      { id: 'a5.frame', title: 'Stack frames and stack diagrams', body: R`
Worksheet example: main's base pointer is 940, main's frame is 40 bytes, func's frame is 16 bytes, the instruction after the call is at 114.

~~~text
address   holds              %rsp after…
  940     main's frame top   (main's %rbp = 940)
  900     ← main's %rsp      SPA = 940 − 40 = 900
  892     114 (return addr)  SPB = 900 − 8   (call pushes)
  884     940 (old %rbp)     SPC = 892 − 8   (pushq %rbp; func's %rbp = 884)
  868     ← func's %rsp      SPD = 884 − 16  (subq $16, %rsp)
~~~

The minimum frame size (without the saved base pointer) is the sum of the locals: 2 ints + 1 pointer = 4 + 4 + 8 = 16 bytes; 3 ints = 12 bytes.
`, checks: ['a5-8', 'gen:frameSize', 'gen:stackDiagram'], alt: 'Walk downward and subtract: each 8-byte bookkeeping item (return address, old %rbp) costs 8, then the locals cost their total size.' }
    ] });

  // ---------------------------------------------------------------- a6
  topic('a6', { subject: 'asm', title: 'Reading assembly back into C', weight: 1.4,
    pitfalls: ['Label each stack slot first: which parameter or local lives at -4, -8, -12?', 'Every return path sets %eax and jumps to leave/ret.', 'Immediates need $ in a fill-in-the-blank.'],
    concepts: [
      { id: 'a6.read', title: 'A method for translating', body: R`
1. **Parameters**: which argument registers are saved, and where («movl %edi, -4(%rbp)» → param 1 at -4).
2. **Locals**: constants stored into other slots are local variables.
3. **Shape**: forward jumps = if/else, backward jumps = loops.
4. **Conditions**: flip the jump to recover the C condition.
5. **Return**: what goes into %eax right before «leave»/«ret».

~~~linesasm
movl %edi, -20(%rbp)   ||| n = first parameter
movl $0, -4(%rbp)      ||| sum = 0 (a local)
movl $1, -8(%rbp)      ||| i = 1
jmp .L2                ||| while loop: test first
.L3: movl -8(%rbp), %eax
     addl %eax, -4(%rbp) ||| sum += i
     addl $1, -8(%rbp)   ||| i++
.L2: movl -8(%rbp), %eax
     cmpl -20(%rbp), %eax
     jle .L3             ||| while (i <= n)
movl -4(%rbp), %eax      ||| return sum
~~~
`, checks: ['a6-2', 'a6-4'], alt: 'Translate like a detective: first name every stack slot, then sketch the jump arrows, then fill in the conditions, then the return value.' },
      { id: 'a6.fill', title: 'Fill-in-the-blank assembly', body: R`
Some questions give C code and assembly with blanks. Example (time_convert):

~~~linesasm
movl %edi, -4(%rbp)    ||| val saved at -4
cmpl $12, -4(%rbp)     ||| A = -4(%rbp): compare val with 12
jle .L2                ||| if !(val > 12) go to the else-if
movl -4(%rbp), %eax
subl $12, %eax         ||| return val − 12
jmp .L3                ||| B = .L3: jump to leave/ret
.L2: cmpl $0, -4(%rbp) ||| C = $0: else if (val == 0)
jne .L4
movl $12, %eax         ||| return 12
jmp .L3
.L4: movl -4(%rbp), %eax ||| D = %eax: return val
.L3: leave
     ret
~~~

:::exam «movl $0, %eax» repeats because every failed check returns 0 on its own path.
`, checks: ['gen:fillIfElse', 'a6-1', 'a6-3'], alt: 'Each blank is a small question: "what is being compared?", "where does this path go next?", "which constant?", "where does a return value go?". Answer them one at a time from the C code.' }
    ] });

  CS.TOPICS = T;
  CS.TOPIC_ORDER = CS.SUBJECTS.flatMap((s) => s.topics);
})(window.CS);
