(function (CS) {
  'use strict';
  const R = String.raw;
  const o = (t, ok, why, mis) => ({ t, ok: !!ok, why: why || '', mis: mis || '' });
  const EX = [];
  let cur = null, sec = null;
  function exam(meta) { cur = Object.assign({ sections: [] }, meta); EX.push(cur); }
  function section(title, note) { sec = { title, note: note || '', items: [] }; cur.sections.push(sec); }
  function q(num, topic, concept, type, text, rest) {
    sec.items.push(Object.assign({ id: 'o-' + cur.id + '-' + num, num: String(num), topic, concept, level: 3, type, q: text, src: 'original', original: true, exam: cur.id }, rest));
  }

  // =====================================================================================
  exam({ id: 't1', title: 'Exam Set 1', short: 'Set 1', kind: 'test', minutes: 75,
    directions: 'For each question choose the most appropriate answer. If the question indicates there is more then 1 answer, choose all that apply.',
    rules: 'Time: 75 minutes. This is a closed note, closed book exam.',
    covers: ['b1', 'b2', 'b3', 'b4', 'b5', 'c1', 'c2', 'c3', 'c4', 'c5', 'c8'] });
  section('Multiple choice');

  q(1, 'c1', 'c1.types', 'mcq', R`~~~c
#include <stdio.h>
int main()
{
    int a;
    int b = 5;
    int c;
    c = 10;
    printf("%d %d %d\n", a, b, c);
    return 0;
}
~~~
1) What is printed from the code above?`, { options: [o('(nil) 5 10', 0, '(nil) is how printf shows a NULL pointer with %p, not an int.'), o('The code compiles, but there is no way to know the value that will print for «a».', 1), o('0 5 10', 0, 'Local variables are NOT set to 0 in C; only globals and statics are.', 'uninit-zero'), o('This code will not compile.', 0, 'Using an uninitialized variable is legal C (gcc may warn).')], explain: '«a» is a local (automatic) variable that was never given a value, so it holds whatever bits were already in that stack slot. The output for «a» is unpredictable.', strategy: 'readdecl' });

  q(2, 'b4', 'b4.vars', 'mcq', R`~~~bash
val=42
echo val
echo "$val"
~~~
2) Is there a difference in what is echoed between the two Bash echo statements above?`, { options: [o('No, these two statements function in the same way.', 0, 'Without $ the shell prints the word itself.', 'bash-quote'), o("Yes, The first statement displays '42' on the terminal; the second displays 'val'", 0, 'Reversed: only $val expands.', 'bash-quote'), o("Yes, The first statement displays 'val' on the terminal; the second displays '42'.", 1), o('Yes, only one of these is valid Bash code. The other will not run.', 0, 'Both are valid; echo just prints its arguments.')], explain: '«echo val» prints the literal word val. «"$val"» expands the variable inside double quotes, giving 42.', strategy: 'quote' });

  q(3, 'c1', 'c1.types', 'mcq', R`~~~c
int main()
{
    int a = 3;
    long b = 100L;
    char c = 'z';

    int total = sizeof(a) + sizeof(b) + sizeof(c);
    printf("Total bytes: %d\n", total);
    return 0;
}
~~~
3) What is displayed by this code? Assume you are running it in our Docker container (or equivalent)`, { options: [o('13', 1), o('16', 0, 'sizeof adds the sizes of the variables; it does not round up to alignment here.', 'sizes-32bit'), o('12', 0, 'long is 8 bytes on our 64-bit container, not 4.', 'sizes-32bit'), o('9', 0, 'int is 4 bytes, long is 8, char is 1.', 'sizes-32bit')], explain: 'int 4 + long 8 + char 1 = 13. (The output line reads «Total bytes: 13».)', strategy: 'sizeof' });

  q(4, 'c4', 'c4.decl', 'mcq', R`~~~c
#include <stdio.h>
int main()
{
    int nums[] = {4, 5, 6};
    int n = 3;
    total(nums, n);
    return 0;
}

int total(int* arr, int size)
{
    int sum = 0;
    for (int i = 0; i < size; i++)
    {
        sum = sum + arr[i];
    }
    printf("%d\n", sum);
    return sum;
}
~~~
4) Above is some code meant to total the values in an array. What is wrong with it? (Only 1 answer)`, { options: [o('The «total» function is called (in «main») before it is declared, so the compiler has no prototype to check the call against.', 1), o('«int nums[]» and the «int* arr» from the function are not compatible types.', 0, 'An array argument is passed as a pointer to its first element, so they match.', 'array-param'), o('The parameter «size» needs to be a pointer.', 0, 'size is only read, so pass-by-value is fine.'), o('The «total» function is never defined anywhere in the file.', 0, 'It is defined after main.')], explain: 'C reads top to bottom. Add the prototype «int total(int* arr, int size);» above main, or move the definition above main.', strategy: 'compile' });

  q(5, 'b1', 'b1.wildcards', 'mcq', R`5) We have a directory with these files: «readme.md», «log_final.txt», «logging.c», «blog.txt», «data.csv». Which command lists every file with «log» somewhere in its name?`, { options: [o('«ls *log?.*»', 0, '? needs exactly one more character before the dot, so log_final.txt and logging.c are missed.', 'glob-prefix'), o('«ls *log*»', 1), o('«ls log*»', 0, 'That only matches names that START with log, so blog.txt is missed.', 'glob-prefix'), o('«ls -a "log"»', 0, 'Quotes stop wildcard expansion, and there is no file named exactly log.', 'glob-prefix')], explain: '«*» on both sides means "anything before, anything after".', strategy: 'cmdparts' });

  q(6, 'b5', 'b5.tests', 'mcq', R`6) Which of the following Bash segments checks whether a file called «config.txt» exists in the current directory?`, { code: true, options: [o('if [[-f $PATH/config.txt ]]; then\n    echo "File exists"\nfi', 0, '[[ needs a space after it, and $PATH is the command search path, not the current directory.', 'bash-test-syntax'), o('if (-f config.txt ); then\n    echo "File exists"\nfi', 0, 'Parentheses run a subshell; tests use [[ ]].', 'bash-test-syntax'), o('if [[-d config.txt ]]; then\n    echo "File exists"\nfi', 0, '-d tests for a directory, and the space after [[ is missing.', 'file-test'), o('if [[ -f config.txt ]]; then\n    echo "File exists"\nfi', 1)], explain: '«-f» is true for an existing regular file. Spaces inside «[[ ]]» are required.', strategy: 'quote' });

  q(7, 'b5', 'b5.tests', 'mcq', R`7) You want your script to require **exactly 2** command-line arguments, and to tell the user if they gave too many or too few. Which snippet is correctly written?`, { code: true, options: [o('if [[ -ne $# 2 ]]; then\n    if [[ -gt $# 2 ]]; then\n        echo "Too many arguments"\n    elif [[ -lt $# 2 ]]; then\n        echo "Too few arguments"\n    fi\nfi', 0, 'The comparison operator goes BETWEEN the two values.', 'bash-test-syntax'), o('if ( $0 -ne 2 ); then\n    if ( $0 -gt 2 ); then\n        echo "Too many arguments"\n    elif ( $0 -lt 2 ); then\n        echo "Too few arguments"\n    fi\nfi', 0, '$0 is the script name, and ( ) is not a test.', 'bash-special'), o('if [[ $@ -ne 2 ]]; then\n    if [[ $@ -gt 2 ]]; then\n        echo "Too many arguments"\n    elif [[ $@ -lt 2 ]]; then\n        echo "Too few arguments"\n    fi\nfi', 0, '$@ is the arguments themselves, not their count.', 'bash-special'), o('if [[ $# -ne 2 ]]; then\n    if [[ $# -gt 2 ]]; then\n        echo "Too many arguments"\n    elif [[ $# -lt 2 ]]; then\n        echo "Too few arguments"\n    fi\nfi', 1)], explain: '«$#» is the number of arguments; «-ne», «-gt», «-lt» compare numbers and sit between the two values.', strategy: 'quote' });

  q(8, 'b1', 'b1.files', 'mcq', R`8) You want to copy a file **and** rename it at the same time. You are in your current working directory and want to just copy «notes.txt» into a subdirectory called «archive», giving it the new name «notes_old.txt». Which command does this?`, { options: [o('«cp -o notes_old.txt notes.txt archive/»', 0, 'cp has no -o option for naming.', 'cp-order'), o('«cp *.txt archive/notes_old.txt»', 0, 'That copies every .txt file, not just notes.txt.', 'cp-order'), o('«cp archive/notes_old.txt notes.txt»', 0, 'Source and destination are reversed.', 'cp-order'), o('«cp notes.txt archive/notes_old.txt»', 1)], explain: '«cp SOURCE DEST»: when DEST includes a file name, the copy gets that name.', strategy: 'cmdparts' });

  q(9, 'c8', 'c8.declare', 'mcq', R`9) which of the following is true about c structs?`, { options: [o('A struct groups related pieces of data - possibly of different types - together under one name, so they can be treated, passed, and organized as a single logical unit.', 1), o('A struct forces all of its members to be stored in the same location for faster access.', 0, 'That describes a union, not a struct.'), o('A struct can only hold members that are all the same type, similar to an array.', 0, 'Members can have different types.'), o('A struct can not be assigned from one to another in any cases.', 0, 'Struct assignment (s2 = s1) copies every member.')], explain: 'A struct is a record: named members, possibly of different types, kept together.', strategy: 'readdecl' });

  q(10, 'c2', 'c2.gcc', 'mcq', R`10) You run GCC as follows. What is the result of the command, assuming there are no errors in your C code? Assume this is the first time you are compiling and «run_me» does not exist.
~~~bash
gcc -Wall -Wextra program.c -o -g run_me
~~~`, { options: [o('GCC creates an executable called «run_me» with all the warnings and debug symbols enabled.', 0, '-o takes the very next word as the output name, and that word is -g.', 'gcc-o'), o('GCC creates an executable called «program.c», overwriting your original C code.', 0, 'program.c is an input file here.', 'gcc-o'), o('GCC tries to make an executable called «program.c» but fails because it cannot find a file named «run_me».', 0, 'The output name is the word after -o.', 'gcc-o'), o('GCC tries to make an executable called «-g» but fails because it cannot find a file named «run_me».', 1)], explain: '«-o» grabs the next word («-g») as the output name. «run_me» is then treated as an input file, which does not exist.', strategy: 'compile' });

  q(11, 'c2', 'c2.stages', 'mcq', R`11) Which step of the compilation process expands macros and handles «#include» and «#define» directives, producing plain C source code as output?`, { options: [o('preprocessor', 1), o('assembler', 0, 'The assembler turns assembly into object code.', 'gcc-stages'), o('compiler', 0, 'The compiler turns C into assembly, after preprocessing.', 'gcc-stages'), o('linker', 0, 'The linker joins object files.', 'gcc-stages')], explain: 'Preprocess → compile → assemble → link. Lines starting with # belong to the preprocessor.', strategy: 'compile' });

  q(12, 'b5', 'b5.functions', 'mcq', R`12) Assume «alpha.txt» contains the text «foo» and «beta.txt» contains the text «bar». What will «beta.txt» contain after running «cat alpha.txt >> beta.txt»?`, { options: [o('bar (unchanged)', 0, '>> does write to the file.', 'append-overwrite'), o('bar followed on the next line by foo', 1), o('beta.txt will be blank', 0, '>> appends; it never empties the file.', 'append-overwrite'), o('foo followed on the next line by bar', 0, 'Appending adds to the END.', 'append-overwrite')], explain: '«>>» appends to the end of the file; «>» would overwrite it.', strategy: 'cmdparts' });

  q(13, 'c5', 'c5.return', 'multi', R`13) Which of the following are valid ways to pass information about an array back to the calling function in C? **(Mark all that apply)**`, { options: [o('Return an array directly from the called function (e.g., «int arr[10] func(void)»).', 0, 'C functions cannot return arrays.', 'dangling-local'), o('Pass the array as a parameter to the called function and modify its contents directly inside the called function.', 1), o('Return a pointer to a static array declared within the called function.', 0, 'In this course a "static array" means an ordinary fixed-size local array; it dies when the function returns, so the pointer dangles.', 'dangling-local'), o('Return a pointer to a dynamically allocated array declared within the called function.', 1)], explain: 'Heap memory lives until free, so returning a malloc\'d pointer works; changes made through an array parameter are seen by the caller. (Note: a local array declared with the keyword «static» would survive, but the course uses "static array" for a fixed-size local array.)', strategy: 'memlife' });

  q(14, 'b3', 'b3.tar', 'mcq', R`14) You have a directory containing «data.c», «data.h», and «main.c». Which command creates an (uncompressed) archive file named «backup.tar» containing all three files?`, { options: [o('«tar backup.tar -cf data.c data.h main.c»', 0, 'The options come first, then the archive name right after f.', 'tar-flags'), o('«tar -cf backup.tar data.c data.h main.c»', 1), o('«tar -xf backup.tar data.c data.h main.c»', 0, '-x extracts.', 'tar-flags'), o('«tar -cf data.c data.h main.c backup.tar»', 0, 'f takes the NEXT word as the archive, so this would overwrite data.c.', 'tar-flags')], explain: '«-c» create, «-f» the archive name follows immediately.', strategy: 'cmdparts' });

  q(15, 'b1', 'b1.wildcards', 'mcq', R`15) What command correctly removes every file in the current directory whose name contains «temp»?`, { options: [o('«rmdir *temp*»', 0, 'rmdir only removes empty directories.', 'rm-dir'), o('«rm temp*»', 0, 'That only matches names starting with temp.', 'glob-prefix'), o('«touch *temp*»', 0, 'touch creates or timestamps files.'), o('«rm *temp*»', 1)], explain: '«*temp*» matches temp anywhere in the name.', strategy: 'cmdparts' });

  q(16, 'c2', 'c2.link', 'multi', R`16) Which of the following statements about the linker are TRUE? **(Mark all that apply)**`, { options: [o('The linker combines object files («.o» files) into a single executable.', 1), o('The linker only runs if we have multiple «.c» files.', 0, 'It always runs, even to link one file with the C library.', 'gcc-stages'), o('The linker turns our C source code into assembly code.', 0, 'That is the compiler.', 'gcc-stages'), o('The linker is responsible for resolving functions used in one file but defined in another.', 1)], explain: 'The linker joins object files and libraries and resolves symbols across them.', strategy: 'compile' });

  q(17, 'b2', 'b2.symbolic', 'mcq', R`17) The long listing for «grades.csv» is:
~~~text
-rw-r----- 1 jsmith Faculty 240 Sep 20 09:15 grades.csv
~~~
Prof Smith («jsmith») owns this file. Prof Lee («klee») and Prof Smith both need to be able to **read and write** the file, and they are in the same group («Faculty»). What single command correctly grants this?`, { options: [o('«chmod g+rw grades.csv»', 1), o('«chmod jsmith,klee+rw grades.csv»', 0, 'chmod takes the classes u, g, o, a, not user names.', 'perm-class'), o('«chmod jsmith+rw klee+rw grades.csv»', 0, 'User names are not chmod classes.', 'perm-class'), o('«chmod u+rw grades.csv»', 0, 'The owner already has rw; klee gets access through the group.', 'perm-class')], explain: 'Smith already has rw as owner. Adding rw for the group gives klee (a Faculty member) the same access.', strategy: 'perm' });

  q(18, 'c3', 'c3.scanf', 'mcq', R`~~~text
3 4 apple,X
12 -8 melon,Q
0 5 kiwi,H
~~~
18) You want to read input from a file with lines formatted like the ones above, reading in 2 ints, a string (with no spaces, up to the comma), and a char. Which one is the right formatter to use in «fscanf»?`, { code: true, options: [o(R`%d%d%s,%c\n`, 0, '%s reads up to whitespace, so it swallows ",X" too.', 'scanset'), o(R`%d %d %[^,],%c\n`, 1), o(R`%d %d %c*,%c\n`, 0, '%c reads one character, not a word.', 'scanset'), o(R`%f %f %[^,],%s\n`, 0, '%f is for floats, and %s would read a string, not one char.', 'format-mismatch')], explain: '«%[^,]» reads every character that is not a comma, then «,» matches the comma and «%c» reads the letter.', strategy: 'readdecl' });

  q(19, 'c4', 'c4.ptrparam', 'mcq', R`~~~c
void swap(int* a, int* b)
{
    // ???
}
~~~
19) You are writing a swap function that correctly exchanges the values of two ints through pointers. Which line correctly performs the swap?`, { code: true, options: [o('int* temp = a; a = b; b = temp;', 0, 'This swaps the local pointer copies, not the ints they point to.', 'missing-deref'), o('int temp = a; a = b; b = temp;', 0, 'a and b are pointers; you must dereference them.', 'missing-deref'), o('int temp = *a; *a = *b; *b = temp;', 1), o('*a = *b; *b = *a;', 0, 'The first assignment destroys *a before it is saved.', 'missing-deref')], explain: 'Save the first value, copy the second over it, then put the saved value in the second, all through «*».', strategy: 'ptrtrace' });

  q(20, 'c4', 'c4.ptrparam', 'mcq', R`~~~c
char c = 'x';
long n = 100;
update(&c, &n);
printf("Now: %c and %ld\n", c, n);
~~~
20) You are passing in 2 parameters to a function in order to "return" 2 updated values. If you want to run the code from above and have «c» and «n» produce updated values, what needs to be the function declaration of «update()»?`, { code: true, options: [o('void update(char*, long*)', 1), o('void update(char c, long n)', 0, 'The call passes addresses (&c, &n), so the parameters must be pointers.', 'pass-by-value'), o('void update(char, long)', 0, 'Pass-by-value copies cannot change the caller\'s variables.', 'pass-by-value'), o('long update(char, int)', 0, 'Wrong types, and still pass-by-value.', 'pass-by-value')], explain: '«&c» is a «char*» and «&n» is a «long*». Writing through them updates the caller\'s variables.', strategy: 'readdecl' });

  q(21, 'c8', 'c8.access', 'mcq', R`~~~c
struct Student {
    char name[50];
    int age;
};

struct Student s1;
~~~
21) Which statement correctly assigns the value 25 to the «age» member of the preceding structure?`, { code: true, options: [o('s1-> age = 25;', 0, '-> is for a POINTER to a struct; s1 is a struct.', 'dot-arrow'), o('Student.age = 25;', 0, 'Student is the type name, not a variable.', 'dot-arrow'), o('s1.age = 25;', 1), o('struct Student.age = 25;', 0, 'You assign to a variable, not to the type.', 'dot-arrow')], explain: 'Use «.» on a struct variable and «->» on a pointer to a struct.', strategy: 'readdecl' });

  q(22, 'c5', 'c5.arith', 'mcq', R`~~~c
int main()
{
    int nums[] = {10, 20, 30, 40};
    int* p = nums;
    p++;
    printf("%d %d\n", *p, nums[0]);
    return 0;
}
~~~
22) What is printed by the preceding code?`, { options: [o('20 20', 0, 'p moved; the array did not change, so nums[0] is still 10.', 'ptr-arith-bytes'), o('This code will not compile.', 0, 'It is valid C.'), o('20 10', 1), o('10 10', 0, 'p++ moves p to the next int.', 'ptr-arith-bytes')], explain: '«p++» moves p one int forward, to nums[1] = 20. nums[0] is unchanged: 10.', strategy: 'ptrtrace' });

  section('Short answer');
  q('SA1', 'c2', 'c2.gcc', 'gcc', R`1. (5pts) You are compiling a C program made up of 3 C files and 2 header files:
~~~text
main.c   file1.h   file1.c   file2.h   file2.c
~~~
How would you compile your code into an executable called «output»? You may assume you are in the directory with all of the files above and only those 5 files are in the directory.`, { pts: 5, gcc: { out: 'output', files: ['main.c', 'file1.c', 'file2.c'], flags: ['-Wall', '-Wextra', '-g'], flagsOptional: true }, answerText: 'gcc -Wall -Wextra -g -o output main.c file1.c file2.c', explain: 'List every .c file and no .h files (headers are pulled in by #include). «-o output» names the executable.', strategy: 'compile' });

  q('SA2', 'c8', 'c8.declare', 'code', R`2. (5pts) Write the declaration for «struct» for a «ChessPiece» below. A ChessPiece should have an x and y position on the chess board and a single-letter label to represent what type of piece it is.`, { pts: 5, starter: 'struct ChessPiece\n{\n    \n};', model: 'struct ChessPiece\n{\n    int x;\n    int y;\n    char label;\n};', rubric: [{ label: 'keyword struct and the name ChessPiece', re: 'struct\\s+ChessPiece' }, { label: 'an int (or similar) x member', re: '\\b(int|short|long|uint8_t|int8_t|char)\\s+x\\s*[;,]' }, { label: 'an int (or similar) y member', re: '\\b(int|short|long|uint8_t|int8_t|char)\\s+(x\\s*,\\s*)?y\\s*;' }, { label: 'a char member for the label', re: '\\bchar\\s+\\w+\\s*;' }, { label: 'semicolon after the closing brace', re: '}\\s*;' }], explain: 'A struct declaration ends with «};». A single letter is a «char», not a string.', strategy: 'codewrite' });

  q('SA3', 'c5', 'c5.params', 'code', R`3. (8pts) Using the header provided below, implement the function. You may not modify the function header.
~~~c
/*
Given an array, sum every other number in the array and store the result into 'sum'.
The first number in the sum should be the one at position 0.
@param nums : The array of numbers
@param length : The length of array nums
@param sum : The location to store the result of the function
*/
void skip_sum(int nums[], int length, int* sum);
~~~`, { pts: 8, starter: 'void skip_sum(int nums[], int length, int* sum)\n{\n    \n}', model: 'void skip_sum(int nums[], int length, int* sum)\n{\n    int total = 0;\n    for (int i = 0; i < length; i += 2)\n    {\n        total += nums[i];\n    }\n    *sum = total;\n}', rubric: [{ label: 'keeps the given header', re: 'void\\s+skip_sum\\s*\\(\\s*int\\s+nums\\s*\\[\\s*\\]\\s*,\\s*int\\s+length\\s*,\\s*int\\s*\\*\\s*sum\\s*\\)' }, { label: 'starts the total at 0', re: '(=\\s*0\\s*;|\\*\\s*sum\\s*=\\s*0)' }, { label: 'visits every other index starting at 0', re: '(i\\s*\\+=\\s*2|i\\s*=\\s*i\\s*\\+\\s*2|%\\s*2\\s*==\\s*0)' }, { label: 'stops before length', re: '<\\s*length' }, { label: 'stores the result through the pointer (*sum = …)', re: '\\*\\s*sum\\s*(\\+)?=' }], explain: 'Use «i += 2» (or test «i % 2 == 0») and write the answer through the pointer with «*sum = total;». Assigning to «sum» itself would only change the local pointer.', strategy: 'codewrite' });

  q('SA4', 'c4', 'c4.decl', 'explain', R`4. (4pts) Examine the following code:
~~~c
#include <stdio.h>
int main()
{
    double nums[] = {11.3, 6.9, 17.2, 2.0, 11.6};
    int size = 5;
    double maximum = max_val(nums, size);
    printf("The maximum value in the array is %lf\n", maximum);
    return 0;
}

//assume all array values are positive
double max_val(double arr[], int len)
{
    double max = -1.0;
    for (int i = 0; i < len; i++)
    {
        if (arr[i] > max)
            max = arr[i];
    }
    return max;
}
~~~
What is wrong with this code? (Hint: it will produce an error on the terminal when compiled)`, { pts: 4, keywords: [{ label: 'max_val is used (called) before it is declared', any: ['before it is declared', 'not declared', 'before the compiler', 'any declaration', 'no declaration', 'before declar', 'implicit', 'no prototype', 'not been declared', 'called before', 'used before', 'declared after', 'defined after', 'below main', 'after main'] }, { label: 'fix: add a prototype above main (or move the definition up)', any: ['prototype', 'declaration above', 'declare it above', 'move', 'above main', 'before main'] }], model: 'max_val is called in main before the compiler has seen any declaration of it. Fix: put the prototype «double max_val(double arr[], int len);» above main (or move the whole function above main).', explain: 'Same idea as question 4: declare before use.', strategy: 'compile' });

  q('SA5', 'b4', 'b4.basics', 'explain', R`5. (4pts) You decide to write a bash script called «backup.sh». You use the command «touch backup.sh» to create the file. You write up your script in the newly-created file, then try to run it, but it does not run. Write the necessary command(s) to run your script. (You may assume the script is written correctly.) There are multiple possible fixes to this problem.`, { pts: 4, keywords: [{ label: 'make it executable with chmod (or run it through bash)', any: ['chmod', 'bash backup.sh', 'sh backup.sh'] }, { label: 'then run it', any: ['./backup.sh', 'bash backup.sh', 'sh backup.sh'] }], model: 'chmod +x backup.sh\n./backup.sh\n\n(Or, without changing permissions: bash backup.sh)', explain: 'A file made with touch has no execute permission. It is a script, not C, so gcc is not involved.', strategy: 'perm' });

  // =====================================================================================
  exam({ id: 't2', title: 'Exam Set 2', short: 'Set 2', kind: 'test', minutes: 75,
    directions: 'For each question choose the most appropriate answer. If the question indicates there is more then 1 answer, choose all that apply.',
    rules: 'Time: 75 minutes. This is a closed note, closed book exam.',
    covers: ['c5', 'c6', 'c7', 'c10', 'c11', 'c12', 'c13', 'c14'] });
  section('Multiple choice');

  q(1, 'c11', 'c11.endian', 'mcq', R`1) Given the code below, what is the target of «ptr»?
~~~c
int x = 0x12345678;
uint8_t* ptr = (uint8_t*)&x;
~~~`, { options: [o('0x56', 0, 'That is the second byte in memory.', 'big-endian'), o('0x12', 0, 'That would be big-endian. Our machine is little-endian.', 'big-endian'), o('0x78', 1), o('0x34', 0, 'That is the third byte in memory.', 'big-endian')], explain: 'Little-endian stores the least significant byte (0x78) at the lowest address, and «ptr» points at the lowest address.', strategy: 'endian' });

  q(2, 'c10', 'c10.hex', 'mcq', R`2) What is «1101 0110 0011» (base 2) converted to base 16?`, { options: [o('0xD63', 1), o('0x6C3', 0, 'Each group of 4 keeps its position.', 'hex-reverse'), o('0xD36', 0, 'Groups were swapped.', 'hex-reverse'), o('0xC63', 0, '1101 is D (13), not C.', 'hex-digit')], explain: '1101 = D, 0110 = 6, 0011 = 3.', strategy: 'group4' });

  q(3, 'c11', 'c11.twos', 'mcq', R`3) In a signed two's complement number, what does the most significant bit tell you?`, { options: [o('Whether the number has overflowed.', 0, 'Overflow is not stored in the number.'), o('The number is even or odd.', 0, 'That is the LEAST significant bit.'), o('Whether the number is larger than 127.', 0, 'Signed 8-bit values are never above 127.'), o('Whether the number is negative or positive.', 1)], explain: 'MSB 1 = negative, 0 = non-negative.', strategy: 'msb' });

  q(4, 'c12', 'c12.shift', 'mcq', R`4) What is the value of «b» after the code below runs?
~~~c
uint8_t a = 0x84;
uint8_t b = a >> 2;
~~~`, { options: [o('0xD1', 0, 'Unsigned right shift fills with 0s, not 1s.', 'unsigned-arith-shift'), o('0x23', 0, 'Bits that fall off the right end are dropped.', 'unsigned-arith-shift'), o('0x21', 1), o('0xD3', 0, 'Unsigned: zero fill.', 'unsigned-arith-shift')], explain: '0x84 = 1000 0100. Shift right 2 with zero fill: 0010 0001 = 0x21.', strategy: 'shift' });

  q(5, 'c14', 'c14.valgrind', 'mcq', R`5) Valgrind reports the following at the end of a run. What does it tell you?
~~~text
==2912== HEAP SUMMARY:
==2912==     in use at exit: 40 bytes in 1 blocks
==2912==   total heap usage: 4 allocs, 3 frees, 4,168 bytes allocated
==2912==
==2912== 40 bytes in 1 blocks are definitely lost in loss record 1 of 1
==2912==    at 0x484D953: calloc (in vgpreload_memcheck-amd64-linux.so)
==2912==    by 0x1091D1: main (leak.c:6)
~~~`, { options: [o('The program wrote past the end of a 40-byte block at «leak.c» line 6.', 0, 'That would be reported as an "Invalid write".', 'leak-vs-invalid'), o('A 40-byte block allocated with «calloc» at «leak.c» line 6 in «main» was never freed.', 1), o('The program freed the same 40-byte block twice.', 0, 'That would be "Invalid free".', 'leak-vs-invalid'), o('The program read from a 40-byte block after it had been freed.', 0, 'That would be "Invalid read".', 'leak-vs-invalid')], explain: '"definitely lost" = a leak. 4 allocs, 3 frees: one block never freed. The stack trace shows where it was allocated.', strategy: 'memlife' });

  q(6, 'c11', 'c11.signed', 'mcq', R`6) What is printed from the following code?
~~~c
uint8_t c = -1;
printf("%d\n", c);
~~~`, { options: [o('-1', 0, 'uint8_t cannot hold a negative value; the bits 0xFF are read as unsigned.', 'unsigned-negative'), o('-128', 0, '-128 is 0x80.', 'unsigned-negative'), o('1', 0, 'Only the bits of -1 are kept: all ones.', 'unsigned-negative'), o('255', 1)], explain: '-1 in 8 bits is 1111 1111. As uint8_t that is 255, and it is promoted to int 255 for printf.', strategy: 'msb' });

  q(7, 'c5', 'c5.arith', 'mcq', R`7) You have an array of 10 ints and you want to retrieve the value at index 4, but you were told to do so without the use of array brackets. Which of the following will correctly do that?`, { code: true, options: [o('int x = *(array+16);', 0, 'Pointer arithmetic already scales by sizeof(int); +4 is enough.', 'ptr-arith-bytes'), o('int x = (array+4);', 0, 'That is the ADDRESS of array[4]; it needs *.', 'ptr-arith-bytes'), o('int x = *(array+12);', 0, 'Pointer arithmetic counts elements, not bytes.', 'ptr-arith-bytes'), o('int x = (array+3);', 0, 'Wrong index and no dereference.', 'ptr-arith-bytes'), o('int x = *(array+3);', 0, 'Index 4 is array + 4.', 'off-by-one'), o('int x = *(array+4);', 1)], explain: '«array[i]» is defined as «*(array + i)».', strategy: 'ptrtrace' });

  q(8, 'c6', 'c6.term', 'mcq', R`8) True/False: **All** arrays in C, must have an extra space for the null terminated character.`, { options: [o('False', 1), o('True', 0, 'Only char arrays used as strings need the \'\\0\'. An int array does not.', 'no-room-null')], explain: 'The null terminator is a rule for C strings only.', strategy: 'stringterm' });

  q(9, 'c11', 'c11.signed', 'mcq', R`9) Which of the following ranges is correct for the given data type? (This is assuming the same size data types in our container)`, { options: [o('-2⁷ - 2⁷-1 -> uint8_t', 0, 'uint8_t is unsigned: 0 to 2⁸-1.', 'range-bits'), o('-2³² - 2³²-1 -> long', 0, 'long is 64 bits: -2⁶³ to 2⁶³-1.', 'range-bits'), o('-2³² - 2³²-1 -> int', 0, 'int is 32 bits, so the exponent is 31: -2³¹ to 2³¹-1.', 'range-bits'), o('-2¹⁵ - 2¹⁵-1 -> short', 1)], explain: 'A signed n-bit type holds -2ⁿ⁻¹ to 2ⁿ⁻¹-1. short is 16 bits.', strategy: 'msb' });

  q(10, 'c7', 'c7.alloc', 'mcq', R`10) Which statement about «malloc» and «calloc» is true?`, { options: [o('«calloc» zero-initializes the memory it returns; «malloc» does not.', 1), o('«malloc» zero-initializes the memory it returns; «calloc» does not.', 0, 'Reversed.', 'calloc-zero'), o('Both zero-initialize the memory; «calloc» just takes two arguments.', 0, 'malloc leaves garbage.', 'calloc-zero'), o('«malloc» allocates on the stack; «calloc» allocates on the heap.', 0, 'Both allocate on the heap.', 'heap-stack')], explain: 'calloc(count, size) zeroes; malloc(bytes) does not.', strategy: 'memlife' });

  q(11, 'c6', 'c6.term', 'mcq', R`11) You are creating a string to store the word «catdog», which of the following will correctly do it?`, { code: true, options: [o('char *catdog = calloc( 7, sizeof(char) );', 1), o('char *catdog = malloc( 6 * sizeof(char) );', 0, 'No room for the \'\\0\'.', 'strlen-null'), o('char *catdog = malloc( 7, sizeof(char) );', 0, 'malloc takes ONE argument.', 'malloc-two-args'), o('char *catdog = calloc( 6, sizeof(char) );', 0, 'No room for the \'\\0\'.', 'strlen-null')], explain: '6 letters + 1 terminator = 7 chars.', strategy: 'stringterm' });

  q(12, 'c11', 'c11.twos', 'mcq', R`12) What is -4 stored as 8-bit hexadecimal integer?`, { options: [o('0x04', 0, 'That is +4.', 'sign-magnitude'), o('0xFC', 1), o('0x8C', 0, 'Setting only the top bit is sign-magnitude.', 'sign-magnitude'), o('0xFB', 0, 'Flip, then ADD 1.', 'ones-complement')], explain: '4 = 0000 0100 → flip 1111 1011 → +1 = 1111 1100 = 0xFC. (Or 256 − 4 = 252.)', strategy: 'twos' });

  q(13, 'c10', 'c10.convert', 'mcq', R`13) What is «0xB7» (base 16) converted to base 10?`, { options: [o('117', 0, 'B is 11, so 11 × 16 = 176.', 'hex-digit'), o('203', 0, 'Check the place values.', 'place-value'), o('183', 1), o('187', 0, '7 ones, not 11.', 'place-value')], explain: '11 × 16 + 7 = 176 + 7 = 183.', strategy: 'placevalue' });

  q(14, 'c7', 'c7.realloc', 'multi', R`14) Which of the following are true about «realloc»? Choose all that apply.`, { options: [o('realloc cannot be used to allocate memory the first time.', 0, 'realloc(NULL, n) behaves like malloc(n).', 'realloc-first'), o('realloc also works on targets that were not dynamically allocated', 0, 'Only pointers from malloc/calloc/realloc (or NULL).', 'realloc-first'), o('realloc can be used to change the allocation size of a dynamically allocated target.', 1), o('realloc will move the data from the original target, if it is retargeting the pointer', 1), o('realloc will free the original target, if it is retargeting the pointer.', 1)], explain: 'If realloc has to move the block, it copies the data and frees the old block. Always catch the result in a temporary pointer first.', strategy: 'memlife' });

  q(15, 'c6', 'c6.funcs', 'mcq', R`15) You create a string as shown in the code below. What is printed when «strlen» is called?
~~~c
char letters[] = "cat0dog";
printf("%lu\n", strlen(letters));
~~~`, { options: [o('3', 0, 'The character \'0\' (digit zero) is not the terminator \'\\0\'.', 'strlen-null'), o('7', 1), o("The code won't compile or run.", 0, 'Valid C.'), o('4', 0, 'strlen counts all 7 characters before the terminator.', 'strlen-null')], explain: 'The 0 here is the digit character \'0\' (ASCII 48), not \'\\0\'. strlen counts c,a,t,0,d,o,g = 7.', strategy: 'stringterm' });

  q(16, 'c7', 'c7.free', 'mcq', R`16) What is the mistake in the following code?
~~~c
int* p = malloc(5 * sizeof(int));
p[0] = 1;
free(p);
printf("%d\n", p[0]);
~~~`, { options: [o('There is no mistake in the code.', 0, 'It reads freed memory.', 'free-null'), o('You must initialize the entire array before you use it.', 0, 'Only the element you read must be set.'), o('You cannot use the pointer like an array.', 0, 'p[0] is the same as *p.'), o('The pointer is being used after it has been freed.', 1)], explain: 'free does not change p; it still holds the old address, but reading through it is undefined behaviour.', strategy: 'memlife' });

  q(17, 'c14', 'c14.valgrind', 'mcq', R`17) Your program «./analyze» takes two command-line arguments, «input.csv» and «10». Which command runs it under valgrind with full details on each leak?`, { code: true, options: [o('valgrind ./analyze --leak-check=full input.csv 10', 0, 'Valgrind options must come BEFORE the program; here --leak-check is passed to analyze.', 'valgrind-order'), o('valgrind -leak-check=full analyze input.csv 10', 0, 'Long options use two dashes, and the program needs ./', 'valgrind-order'), o('valgrind --leak-check=full ./analyze input.csv 10', 1), o('./analyze valgrind --leak-check=full input.csv 10', 0, 'valgrind has to be the command that runs.', 'valgrind-order')], explain: 'valgrind [valgrind options] ./program [program arguments].', strategy: 'cmdparts' });

  q(18, 'c7', 'c7.alloc', 'mcq', R`18) Where does memory returned by «malloc» live, and how long does it last?`, { options: [o('On the stack, and it is freed automatically when the function returns.', 0, 'That describes local variables.', 'heap-stack'), o('On the heap, until you call free on it (or the program ends).', 1), o('On the heap, and it is freed automatically when the pointer goes out of scope.', 0, 'C has no garbage collector.', 'heap-stack'), o('On the stack, until you call free on it (or the program ends).', 0, 'malloc uses the heap.', 'heap-stack')], explain: 'Heap memory lives until free.', strategy: 'memlife' });

  q(19, 'c12', 'c12.ops', 'mcq', R`19) What is the value of «0x3C ^ 0x0F»?`, { note: 'This option is listed twice; both are kept.', options: [o('0x33', 1), o('0x0C', 0, 'That is 0x3C & 0x0F.', 'xor-or'), o('0x3F', 0, 'That is 0x3C | 0x0F.', 'xor-or'), o('0x33', 1)], explain: '0011 1100 ^ 0000 1111 = 0011 0011 = 0x33. (This option appears twice.)', strategy: 'bitwise' });

  q(20, 'c12', 'c12.mask', 'mcq', R`20) Suppose you have a variable declared as «uint8_t flags» and you are trying to clear bit 2. We start counting bits with bit 0 being the least significant bit, and bit 7 is the most significant bit. Which of the following will clear bit 2?`, { code: true, options: [o('flag = flag & ^(1<<2)', 0, '^ is XOR; it is not a unary operator.', 'mask-and'), o('flag = flag & ~(1<<2)', 1), o('flag = flag & (1<<3)', 0, 'That keeps only bit 3.', 'mask-and'), o('flag = flag & ~(1<<3)', 0, 'Wrong bit: bit 3.', 'mask-and'), o('flag = flag & (1<<2)', 0, 'That keeps ONLY bit 2 and clears everything else.', 'mask-and')], explain: '«~(1<<2)» is 1111 1011; AND with it clears bit 2 and keeps the rest.', strategy: 'mask' });

  q(21, 'c12', 'c12.shift', 'mcq', R`21) What is stored in «n» after the following code runs?
~~~c
uint8_t n = -42;
n = n >> 3;
~~~`, { options: [o('0xD6', 0, 'That is -42 before the shift.', 'unsigned-arith-shift'), o('0x1A', 1), o('0xFA', 0, 'uint8_t is unsigned, so the shift fills with 0s.', 'unsigned-arith-shift'), o('0x05', 0, 'Shift the stored bits of -42 (0xD6), not +42.', 'unsigned-arith-shift')], explain: '-42 → 0xD6 = 1101 0110. Unsigned shift right 3: 0001 1010 = 0x1A.', strategy: 'shift' });

  q(22, 'c14', 'c14.gdb', 'mcq', R`22) You are stopped in gdb at this line, and «compute» is a function you wrote. You want to execute the whole line without stepping into «compute». Which command do you use?`, { options: [o('step', 0, 'step goes INTO compute.', 'gdb-next-step'), o('continue', 0, 'continue runs to the next breakpoint.', 'gdb-next-step'), o('finish', 0, 'finish runs until the CURRENT function returns.', 'gdb-next-step'), o('next', 1)], explain: 'next = run this line, treating calls as one step.', strategy: 'debug' });

  q(23, 'c11', 'c11.twos', 'mcq', R`23) Which of these 8-bit values represents a negative number when interpreted as signed two's complement?`, { options: [o('0x40', 0, 'Top bit 0.', 'signed-as-unsigned'), o('0x7F', 0, '0x7F = 127, the largest positive.', 'signed-as-unsigned'), o('0x01', 0, 'Top bit 0.', 'signed-as-unsigned'), o('0x80', 1)], explain: '0x80 = 1000 0000: top bit set → -128.', strategy: 'msb' });

  q(24, 'c14', 'c14.gdb', 'mcq', R`24) Which gdb command sets a breakpoint at line 22 of the file «math_utils.c»?`, { code: true, options: [o('break set math_utils.c 22', 0, 'Not gdb syntax.', 'gdb-cmds'), o('break math_utils.c:22', 1), o('stop math_utils.c 22', 0, 'Not a gdb command.', 'gdb-cmds'), o('set break 22 math_utils.c', 0, 'Not gdb syntax.', 'gdb-cmds')], explain: 'break FILE:LINE (or b FILE:LINE).', strategy: 'debug' });

  q(25, 'c11', 'c11.signed', 'mcq', R`25) What is printed by the following code?
~~~c
int s = -1;
unsigned int u = 3;
if (s < u)
    printf("less\n");
else
    printf("not less\n");
~~~`, { options: [o('less', 0, 'Mixed signed/unsigned: s is converted to unsigned.', 'signed-unsigned-compare'), o('not less', 1), o('The code will not compile.', 0, 'It compiles (with a warning at most).'), o('You cannot determine what will be output.', 0, 'The conversion rule is fixed.', 'signed-unsigned-compare')], explain: 'When int meets unsigned int, the int is converted to unsigned: -1 becomes 4294967295, which is not less than 3.', strategy: 'msb' });

  section('Short answer');
  q(26, 'c11', 'c11.twos', 'fill', R`26. Write -45 using 8 bits using 2s complement to represent the value in both binary and hexadecimal. For credit, you must show your work in converting from decimal to at least one of the two answers.`, { blanks: [{ label: 'Binary (8 bits)', num: -45 & 0xFF, base: 2 }, { label: 'Hexadecimal', num: -45 & 0xFF, base: 16 }], answerText: '1101 0011 = 0xD3', steps: ['45 = 32 + 8 + 4 + 1 = 0010 1101', 'Flip every bit: 1101 0010', 'Add 1: 1101 0011', 'Group into hex: 1101 = D, 0011 = 3 → 0xD3'], explain: 'Check: 256 − 45 = 211 = 0xD3.', strategy: 'twos' });

  q(27, 'c11', 'c11.signed', 'fill', R`27. What is the value of «0xA9» when you interpret it as an unsigned decimal and as a signed decimal? Show your work for credit.`, { blanks: [{ label: 'Unsigned', num: 169, base: 10 }, { label: 'Signed', num: -87, base: 10 }], answerText: 'unsigned 169, signed -87', steps: ['0xA9 = 1010 1001', 'Unsigned: 128 + 32 + 8 + 1 = 169', 'Top bit is 1, so signed = 169 − 256 = −87', 'Check by flipping: 0101 0110 + 1 = 0101 0111 = 87 → −87'], explain: 'Signed value = unsigned value − 2⁸ when the top bit is set.', strategy: 'msb' });

  q(28, 'c7', 'c7.alloc', 'code', R`28. Write the following function:
«make_squares» dynamically allocate an array of n ints, and fill it so that «arr[i]» holds «i * i», and return it.
Return NULL if n is not positive or if the allocation fails.
Use the following signature
~~~c
int* make_squares( int n );
~~~
Use the signature from the description above. Write the entire function including the header line.`, { starter: 'int* make_squares(int n)\n{\n    \n}', model: 'int* make_squares(int n)\n{\n    if (n <= 0)\n    {\n        return NULL;\n    }\n    int* arr = malloc(n * sizeof(int));\n    if (arr == NULL)\n    {\n        return NULL;\n    }\n    for (int i = 0; i < n; i++)\n    {\n        arr[i] = i * i;\n    }\n    return arr;\n}', rubric: [{ label: 'header int* make_squares(int n)', re: 'int\\s*\\*\\s*make_squares\\s*\\(\\s*int\\s+n\\s*\\)' }, { label: 'returns NULL when n is not positive', re: 'n\\s*(<=\\s*0|<\\s*1)' }, { label: 'allocates n ints (malloc(n * sizeof(int)) or calloc(n, sizeof(int)))', re: '(malloc\\s*\\(\\s*n\\s*\\*\\s*sizeof\\s*\\(\\s*int\\s*\\)|malloc\\s*\\(\\s*sizeof\\s*\\(\\s*int\\s*\\)\\s*\\*\\s*n|calloc\\s*\\(\\s*n\\s*,\\s*sizeof\\s*\\(\\s*int\\s*\\))' }, { label: 'checks the allocation for NULL', re: '(==\\s*NULL|!\\s*arr|NULL\\s*==)' }, { label: 'fills arr[i] = i * i', re: '\\[\\s*i\\s*\\]\\s*=\\s*i\\s*\\*\\s*i' }, { label: 'does not free the array it returns', re: 'free\\s*\\(', neg: true }, { label: 'returns the array', re: 'return\\s+\\w+\\s*;' }], explain: 'Check n first, allocate, check NULL, fill, return. Never free memory you are about to return: the caller frees it.', strategy: 'codewrite' });

  q(29, 'c7', 'c7.leak', 'explain', R`29. Examine the code below. When compiled and run, it appears to work, but there are 2 bugs. What are the 2 bugs? How would you fix them? Use line numbers to help identify which lines would be changed or where you would add code.
~~~c
 1  #include <stdio.h>
 2  #include <stdlib.h>
 3  
 4  int* build(int n)
 5  {
 6      int* arr = malloc(n * sizeof(int));
 7      for (int i = 0; i <= n; i++)
 8          arr[i] = i * 2;
 9      return arr;
10  }
11  
12  int main()
13  {
14      int* a = build(5);
15      printf("%d\n", a[4]);
16      return 0;
17  }
~~~`, { keywords: [{ label: 'the loop uses <= n and writes one past the end (out of bounds)', any: ['<=', 'out of bound', 'past the end', 'off by one', 'off-by-one', 'i < n', 'i<n', 'overflow', 'arr[n]', 'arr[5]'] }, { label: 'the array is never freed (memory leak): add free(a)', any: ['free', 'leak'] }], model: 'Bug 1 (line 7): «i <= n» writes arr[5], one past the 5-int block. Change it to «i < n».\nBug 2 (main): the array is never freed, so it leaks. Add «free(a);» before «return 0;» (after line 15).', explain: 'It "appears to work" because writing one int past a small heap block often does not crash right away. Valgrind reports both bugs.', strategy: 'debug' });

  q(30, 'c12', 'c12.count', 'code', R`30. You are using a one byte flag and you need to write a function that counts the number of bits that are set to 1. Write a function that uses bitwise operations to return the number of bits that are 1. For example, in «0xA7» there are 5 ones. Use the following function signature:
~~~c
int number_of_ones( uint8_t byte );
~~~
Write the entire function, including the function header.`, { starter: 'int number_of_ones(uint8_t byte)\n{\n    \n}', model: 'int number_of_ones(uint8_t byte)\n{\n    int count = 0;\n    for (int i = 0; i < 8; i++)\n    {\n        if ((byte >> i) & 1)\n        {\n            count++;\n        }\n    }\n    return count;\n}', rubric: [{ label: 'header int number_of_ones(uint8_t byte)', re: 'int\\s+number_of_ones\\s*\\(\\s*uint8_t\\s+byte\\s*\\)' }, { label: 'a counter starting at 0', re: '=\\s*0\\s*;' }, { label: 'looks at 8 bits (loop to 8, or until byte is 0)', re: '(<\\s*8|<=\\s*7|byte\\s*(!=\\s*0|>\\s*0)|while\\s*\\(\\s*byte\\s*\\))' }, { label: 'tests a bit with & 1 (or a mask 1 << i)', re: '(&\\s*1\\b|&\\s*\\(\\s*1\\s*<<|&\\s*0x01|1\\s*<<\\s*i\\s*\\)?\\s*&)' }, { label: 'shifts (>> or <<)', re: '(>>|<<)' }, { label: 'returns the count', re: 'return\\s+\\w+\\s*;' }], explain: 'Look at the lowest bit with «& 1», then shift right; repeat 8 times.', strategy: 'codewrite' });

  // =====================================================================================
  exam({ id: 'pf', title: 'Full Exam Set', short: 'Full set', kind: 'final', minutes: 120,
    directions: 'Multiple choice: answer each question with the BEST option. Each question is intended to have a SINGLE answer. Short answer: answer each question in the space provided.',
    rules: 'The real final: Monday, December 14, 7:00–9:00pm. Scratch paper, a basic 6-function calculator and one handwritten 3"×5" cheat sheet are allowed.',
    covers: ['a2', 'a3', 'a4', 'a5', 'a6', 'b1', 'c2', 'c5', 'c7', 'c11', 'c12', 'c13'] });
  section('Version A – Multiple Choice');

  q(1, 'a3', 'a3.lea', 'mcq', R`1. This line is in my assembly code:
~~~asm
leaq -8(%rsp, %rax, 4), %rdx
~~~
Assume: «%rax» holds 3 (decimal) «%rsp» is the address 0x30
What address will be used to load a value into «%rdx»?`, { options: [o('a. 0x2F', 0, 'Add the scaled index: 3 × 4 = 12.', 'lea-noscale'), o('b. 0x34', 1), o('c. 0x44', 0, 'The displacement is −8, not +8.', 'lea-noscale'), o('d. 0x1C', 0, 'Base + index × scale + displacement.', 'lea-noscale')], explain: 'D(B, I, S) = D + B + I × S = −8 + 0x30 + 3 × 4 = 48 − 8 + 12 = 52 = 0x34.', strategy: 'addrformula' });

  q(2, 'c13', 'c13.cast', 'mcq', R`2. What does the following code output when run on rlogin?
~~~c
void function()
{
    int64_t x = 0xABCDEF9876543210;
    int16_t* ptr = (int16_t*) &x;
    ptr++;
    *ptr = 0x8888;
    printf("0x%lX\n", x);
}
~~~`, { options: [o('a. 0xABCDEF9888883210', 1), o('b. 0xABCD888876543210', 0, 'Little-endian: ptr+1 is bytes 2–3 counted from the LOW end.', 'big-endian'), o('c. 0x8888', 0, 'Only 2 of the 8 bytes change.', 'ptr-arith-bytes'), o('d. 0x0000ABCD98768888', 0, 'Nothing is shifted.', 'ptr-arith-bytes')], explain: 'As int16_t pieces from the lowest address: 0x3210, 0x7654, 0xEF98, 0xABCD. ptr++ moves to the second piece (0x7654) and replaces it with 0x8888.', strategy: 'endian' });

  q(3, 'b1', 'b1.files', 'mcq', R`3. Which of the following sets of Linux commands will swap the contents of «fileA.txt» and «fileB.txt»? You may assume the commands execute one after another. (Hint: the «touch» command creates a new, blank file)`, { code: true, options: [o('a. mv fileA.txt fileB.txt\n   mv fileB.txt fileA.txt', 0, 'The first mv destroys fileB.txt.', 'mv-overwrite'), o('b. touch temp.txt\n   cp fileA.txt temp.txt\n   cp temp.txt fileB.txt', 0, 'fileA.txt never receives fileB\'s contents.', 'mv-overwrite'), o('c. touch temp.txt\n   cp fileA.txt temp.txt\n   cp fileB.txt fileA.txt\n   mv temp.txt fileB.txt', 1), o('d. mv fileA.txt temp.txt\n   cp fileB.txt temp.txt\n   cp temp.txt fileA.txt', 0, 'The second line overwrites the saved copy of A.', 'mv-overwrite')], explain: 'Save A, copy B over A, move the saved A into B.', strategy: 'cmdparts' });

  q(4, 'c2', 'c2.link', 'mcq', R`4. Examine the three files and the compile command provided below.
~~~text
compile line ——————————————
gcc -o help -Wall -Wextra -g main.c

main.c ————————————————————
#include "help.h"
int main()
{
    help();
    return 0;
}

help.h ————————————————————
void help();

help.c ————————————————————
#include "help.h"
#include <stdio.h>
void help()
{
    printf("Help meeeee!\n");
}
~~~
This code produces a linker error when compiled:
~~~text
undefined reference to 'help' collect2: error: ld returned 1 exit status
~~~
What is causing this error?`, { options: [o('a. The help() function has private visibility in the help.c file and cannot be used in main.c.', 0, 'Functions have external linkage by default (unless static).', 'linkage-func'), o('b. The name of the executable cannot be the same as one of the C files. The compiler gets confused.', 0, 'The executable is called help, not help.c.', 'gcc-o'), o('c. help.c and help.h are not in the compile line. All C and H files are needed for a proper link.', 0, 'Header files never go on the gcc line.', 'gcc-headers'), o('d. help.c is not included in the compile line. All C files are needed for a proper link.', 1)], explain: 'The header gave the declaration, so main.c compiles. The definition lives in help.c, which was never compiled, so the linker cannot find it.', strategy: 'compile' });

  q(5, 'c11', 'c11.signed', 'mcq', R`5. Assume all answer choices below are of type «int8_t». Which option has a value greater than 100 (decimal)?`, { options: [o('a. 0x80', 0, 'Top bit set: −128.', 'signed-as-unsigned'), o('b. 0x79', 1), o('c. 0xA1', 0, 'Top bit set: negative (−95).', 'signed-as-unsigned'), o('d. 0x42', 0, '0x42 = 66.')], explain: 'Only 0x00–0x7F are positive in int8_t. 0x79 = 7 × 16 + 9 = 121.', strategy: 'msb' });

  q(6, 'c6', 'c6.term', 'mcq', R`6. True or False: All arrays in C must have an extra index for the null-terminating character.`, { options: [o('a. True', 0, 'Only strings (char arrays) need the terminator.', 'no-room-null'), o('b. False', 1)], explain: 'A string needs one extra slot for the null terminator.', strategy: 'stringterm' });

  q(7, 'c5', 'c5.arith', 'mcq', R`7.
~~~c
int arr_max(int arr[], int size){
    int max = arr[0];
    int i = 0;
    while ( i < size ) {
        if ( arr[i] > max )
            max = arr[i];
        i++;
    }
    return max;
}
~~~
Which of the following is logically equivalent to the function above?`, { code: true, options: [o('a. int ptr_max(int* arr, int size) {\n    int max = *arr;\n    int i = 0;\n    while ( i < size ) {\n        if ( *arr > max )\n            max = *arr;\n        i++;\n        arr++;\n    }\n    return max;\n}', 1), o('b. int ptr_max(int* arr, int size) {\n    int max = *arr;\n    int i = 0;\n    while ( i < size ) {\n        if ( *arr > max )\n            max = *arr;\n        i++;\n    }\n    return max;\n}', 0, 'arr never moves, so it only ever looks at the first element.', 'ptr-arith-bytes'), o('c. int ptr_max(int* arr, int size) {\n    int max = *arr;\n    int i = 0;\n    while ( i < size ) {\n        if ( *(arr + i) > max )\n            max = *(arr + i);\n        arr++;\n    }\n    return max;\n}', 0, 'i never changes, so the loop never ends (and arr + i double-counts the move).', 'ptr-arith-bytes'), o('d. int ptr_max(int* arr, int size)\n{\n    int max = *(arr + 0);\n    int i = 0;\n    while ( i < size ) {\n        if ( *arr > max )\n            max = *arr;\n        arr++;\n    }\n    return max;\n}', 0, 'i is never incremented: an infinite loop that runs off the array.', 'ptr-arith-bytes')], explain: 'Moving the pointer with arr++ and reading *arr visits the same elements as arr[i] with i++, as long as both i and arr advance.', strategy: 'ptrtrace' });

  q(8, 'c12', 'c12.shift', 'mcq', R`8. What does the following function print?
~~~c
void function()
{
    int8_t x = 0x6C; // 0110 1100
    int8_t y = x << 2;
    if ( (y >> 2) == x )
    {
        x = x & 0xF0;
    }
    else
    {
        x = x | 0xF0;
    }
    printf("%d\n", x);
}
~~~`, { options: [o('a. 108', 0, 'x does change in one of the branches.'), o('b. 252', 0, 'x is int8_t, so 0xFC prints as a signed value.', 'unsigned-negative'), o('c. -4', 1), o('d. 96', 0, 'That would be the & 0xF0 branch; the test is false.', 'unsigned-arith-shift')], explain: 'x << 2 = 0x1B0, stored in int8_t as 0xB0 (negative, −80). y >> 2 is an arithmetic shift: −20, which is not 108. So x = 0x6C | 0xF0 = 0xFC = −4.', steps: ['0x6C << 2 = 1 1011 0000; keep 8 bits: 1011 0000 = 0xB0 = −80', '−80 >> 2 = −20 (sign bit copied in)', '−20 ≠ 108 → else branch', '0110 1100 | 1111 0000 = 1111 1100 = 0xFC = −4'], strategy: 'shift' });

  q(9, 'a5', 'a5.conv', 'mcq', R`9. If «main()» calls «func(5, 7)», how do the 5 and 7 get communicated from «main()» to «func()» in the computer's hardware (assuming x86_64 architecture)?`, { options: [o('a. main() will push the memory addresses of 5 and 7 onto the stack; func() will pop the memory addresses off the stack and dereference them to retrieve the values.', 0, 'x86-64 passes the first 6 arguments by value in registers.', 'param-regs'), o('b. No extra communication is needed. main() and func() are both present on the stack at the same time, so the values do not need to be transferred.', 0, 'Each function has its own frame; values must be passed.', 'param-regs'), o('c. main() will push the values 5 and 7 onto the stack; func() will refer to the memory locations on the stack to retrieve the values.', 0, 'That is the old 32-bit convention; x86-64 uses registers first.', 'param-regs'), o('d. main() will transfer the values 5 and 7 into registers; func() will retrieve 5 and 7 from those registers at the start of its execution.', 1)], explain: '5 goes in %edi and 7 in %esi (first and second argument registers).', strategy: 'convention' });

  q(10, 'a3', 'a3.deref', 'mcq', R`10. Examine the following lines of assembly. What happens when these lines are executed? (These lines out of context are sufficient to answer the question.)
~~~asm
movq $0, -8(%rbp)
movq -8(%rbp), %rax
movl $10, (%rax)
~~~`, { options: [o('a. %rax now holds a pointer to target 10', 0, '%rax holds 0, and the store goes to address 0.', 'lea-deref'), o('b. the code crashes (segfault)', 1), o('c. %rax now holds a pointer with a value of 10 (the memory address is 10)', 0, '(%rax) writes to memory; %rax itself stays 0.', 'lea-deref'), o('d. 4 pointers are moved to %rax due to the q in movq', 0, 'q means an 8-byte move, one value.', 'suffix')], explain: 'A local pointer is set to 0 (NULL), loaded into %rax, and then «(%rax)» writes to address 0: a NULL dereference → segfault.', strategy: 'asmtrace' });

  q(11, 'c1', 'c1.types', 'mcq', R`11. How many times does the following loop print "hi"?
~~~c
for (int i = 0; i < (sizeof(short) + sizeof(char*)); i++)
{
    printf("hi\n");
}
~~~`, { options: [o('a. 17', 0, 'short is 2 bytes, not 9.', 'sizes-32bit'), o('b. 80', 0, 'sizeof counts bytes, not bits.', 'sizes-32bit'), o('c. 10', 1), o('d. 3', 0, 'char* is a pointer: 8 bytes on 64-bit, not 1.', 'sizes-32bit')], explain: 'sizeof(short) = 2, sizeof(char*) = 8 (every pointer is 8 bytes on our 64-bit machine). 2 + 8 = 10.', strategy: 'sizeof' });

  q(12, 'a5', 'a5.frame', 'mcq', R`12. What is the minimum possible size of the stack frame if you have 2 ints and 1 pointer as local variables in your function?`, { options: [o('a. 16 bytes', 1), o('b. 28 bytes', 0, 'A pointer is 8 bytes, not 20.', 'sizes-32bit'), o('c. 12 bytes', 0, 'A pointer is 8 bytes on x86-64.', 'sizes-32bit'), o('d. 24 bytes', 0, 'Two ints share one 8-byte slot: 4 + 4 + 8 = 16.', 'sizes-32bit')], explain: '4 + 4 + 8 = 16 bytes.', strategy: 'framesum' });

  section('Version A – Short Answer');
  q('SA1', 'a6', 'a6.fill', 'fill', R`1. The following assembly code is intended to convert military time (0-23 hours) to a standard clock time. Here is the corresponding C code:
~~~c
int time_convert(int val) { //val given in 0-23 hours
    if (val > 12) {
        return (val - 12);
    }
    else if (val == 0) {
        return 12;
    }
    else {
        return val;
    }
}
~~~
Fill in the gaps in the assembly.
~~~asm
time_convert:
    pushq %rbp
    movq %rsp, %rbp
    subq $8, %rsp
    movl %edi, -4(%rbp)
    cmpl $12, < A >
    jle .L2
    movl -4(%rbp), %eax
    subl $12, %eax
    jmp < B >
.L2:
    cmpl < C >, -4(%rbp)
    jne .L4
    movl $12, %eax
    jmp .L3
.L4:
    movl -4(%rbp), < D >
.L3:
    leave
    ret
~~~`, { blanks: [{ label: 'A', accept: ['-4(%rbp)'] }, { label: 'B', accept: ['.L3', 'L3'] }, { label: 'C', accept: ['$0', '$0x0'] }, { label: 'D', accept: ['%eax'] }], answerText: 'A: -4(%rbp)   B: .L3   C: $0   D: %eax', steps: ['val was saved at -4(%rbp), so A compares 12 with -4(%rbp).', 'After computing val − 12 the function must skip to the end: B is .L3.', 'The else-if tests val == 0: C is $0.', 'The return value goes in %eax: D is %eax.'], explain: 'jle is the opposite of val > 12, so it jumps to the else-if when the condition fails.', strategy: 'opposite' });

  q('SA2', 'c7', 'c7.leak', 'explain', R`2. You run Valgrind on the following code.
~~~c
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>

struct String
{
    char* string;      //pointer to the letters in the string
    uint32_t length;   //number of letters in the string
};

struct String* create_string( char* word )
{
    struct String* s = malloc(sizeof(struct String));
    s->string = calloc( strlen(word) + 1, sizeof(char) );
    strcpy( s->string, word );
    s->length = strlen(word);
    return s;
}

int main()
{
    struct String *s1, *s2, *s3;
    s1 = create_string( "Senger" );
    s2 = create_string( "Cao" );
    s3 = create_string( "CS2505" );
    free(s1);
    free(s2);
    free(s3);
    return 0;
}
~~~
It produces this report.
~~~text
==3867582== HEAP SUMMARY:
==3867582==     in use at exit: 18 bytes in 3 blocks
==3867582==   total heap usage: 6 allocs, 3 frees, 66 bytes allocated
~~~
A) Why does this code leak memory? What allocation(s) is not freed?
B) The Valgrind report says that 18 bytes are lost from 3 blocks. What exactly was stored in those 18 bytes?`, { keywords: [{ label: 'the inner s->string (calloc) blocks are never freed', any: ['->string', 's->string', 'string field', 'inner', 'calloc', 'letters', 'char array', 'the string'] }, { label: 'fix: free(s->string) before free(s)', any: ['free(s1->string', 'free(s->string', 'free the string', 'free(s1->', 'before free'] }, { label: 'the 18 bytes are the three words with their null terminators: Senger\\0 (7) + Cao\\0 (4) + CS2505\\0 (7)', any: ['senger', '\\0', 'null', 'terminator', '7 + 4 + 7', '7+4+7'] }], model: 'A) free(s1) only frees the struct. The calloc\'d letter arrays (s->string) inside each struct are never freed. Fix: free(s1->string) before free(s1), and the same for s2 and s3.\nB) The characters of the three words plus their terminators: "Senger\\0" (7 bytes) + "Cao\\0" (4) + "CS2505\\0" (7) = 18 bytes in 3 blocks.', explain: 'Free from the inside out: every malloc/calloc needs its own free.', strategy: 'memlife' });

  q('SA3', 'c11', 'c11.overflow', 'explain', R`3. The following C code searches an array for a given value. If the value is found, it returns 1; otherwise, it returns 0.
~~~c
#include <inttypes.h>
int find_match(int match, int arr[], int length)
{
    for (int8_t i = 0; i < length; i++)
    {
        if (arr[i] == match)
        {
            return 1;
        }
    }
    return 0;
}
~~~
A) Describe the logical mistake in the code.
B) Describe BOTH a situation where the code works correctly and where the code works incorrectly.`, { keywords: [{ label: 'i is int8_t, so it can only reach 127', any: ['int8_t', '127', '8 bit', '8-bit', 'one byte'] }, { label: 'it overflows / wraps to negative (-128)', any: ['overflow', 'wrap', '-128', 'negative'] }, { label: 'works when length <= 128, fails when length > 128', any: ['128', 'small array', 'larger than', 'more than', 'bigger than', 'long array'] }], model: 'A) The loop counter is an int8_t, whose largest value is 127. After 127, i++ wraps around to −128, so i never reaches a large length and indexes go negative.\nB) Works: arrays with up to 128 elements (or when the match is found early). Fails: length above 128 and the match is not in the first 128 elements; the loop reads arr[−128]… and may loop forever or crash. Fix: make i an int.', explain: 'Match the counter type to the length type.', strategy: 'msb' });

  q('SA4', 'c12', 'c12.mask', 'code', R`4. Here is another problem from the Datalab (Project 2). Implement the function below. You do not have an operator limit; however, be aware that the original operator limit was 3, so you do not need many to solve this problem.
You are under all of the same restrictions as Datalab (no constants bigger than 8 bits, no conditional statements, no loops, only the listed legal operations, no unsigned ints, etc.) If you have a question about what is legal, ask.
~~~c
/*
 * specialBits - return bit pattern 0xffca3fff
 * Legal ops: ! ~ & ^ | + << >>
 */
int specialBits();
~~~`, { starter: 'int specialBits()\n{\n    \n}', model: 'int specialBits()\n{\n    return ~(0xD7 << 14);\n}', rubric: [{ label: 'header int specialBits()', re: 'int\\s+specialBits\\s*\\(\\s*(void)?\\s*\\)' }, { label: 'uses the 8-bit constant 0xD7 (215)', re: '(0xd7|\\b215\\b)' }, { label: 'shifts it left by 14', re: '<<\\s*14' }, { label: 'inverts with ~', re: '~' }, { label: 'no constant wider than 8 bits', re: '0x[0-9a-f]{3,}', neg: true }], explain: '~0xffca3fff = 0x0035c000. Take away the 14 trailing zeros: 0x35c000 >> 14 = 0xD7. So build 0xD7 << 14 and flip it: ~(0xD7 << 14).', steps: ['Flip the target: ~0xFFCA3FFF = 0x0035C000', '0x0035C000 = 0000 0000 0011 0101 1100 0000 0000 0000', 'The 1s run from bit 14 to bit 21: 1101 0111 = 0xD7', 'Answer: ~(0xD7 << 14)'], strategy: 'mask' });

  // =====================================================================================
  exam({ id: 'aw', title: 'Assembly worksheet', short: 'Asm worksheet', kind: 'worksheet', minutes: 40,
    directions: 'In-class group worksheet on reading and writing x86-64 assembly.',
    covers: ['a2', 'a3', 'a4', 'a5', 'a6'] });
  section('Questions');

  q(1, 'a4', 'a4.loops', 'mcq', R`How many times does the loop in the code below run if the first parameter has a value of 6 and the second has a value of 8? (Stack frame setup and destruction lines removed for brevity.)
~~~asm
func:
    ...
    movl %edi, -4(%rbp)
    movl %esi, -8(%rbp)
    jmp .L2
.L3:
    addl $1, -4(%rbp)
.L2:
    movl -4(%rbp), %eax
    cmpl -8(%rbp), %eax
    jl .L3
    movl -8(%rbp), %eax
    …
~~~`, { options: [o('infinite', 0, 'The first value grows by 1 each pass, so the test eventually fails.', 'loop-count'), o('6', 0, 'Count the passes from 6 up to 8.', 'loop-count'), o('2', 1), o('3', 0, 'At 8 the test 8 < 8 fails, so the body does not run a third time.', 'loop-count')], explain: 'It is a while loop (jmp to the test first): while (a < b) a++. With a = 6, b = 8 the body runs for a = 6 and a = 7: 2 times.', strategy: 'ctrlshape' });

  q(2, 'a3', 'a3.lea', 'mcq', R`Assume we have the address of an array of doubles stored into «%rax». If we run «leaq 8(%rax, 0, 1),%rbx», what array element's address is stored in «%rbx»?`, { options: [o('array[0]', 0, 'There is a displacement of 8 bytes.', 'lea-noscale'), o('array[7]', 0, '8 is a byte offset, not an index.', 'lea-noscale'), o('array[1]', 1), o('array[2]', 0, 'A double is 8 bytes, so 8 bytes is one element.', 'lea-noscale')], explain: 'Address = %rax + 8 bytes; a double is 8 bytes, so that is array[1].', strategy: 'addrformula' });

  q(3, 'a4', 'a4.if', 'mcq', R`How would you implement the following in assembly? Assume that «x» is stored at «%rbp-4».
~~~c
if ( x != 2 )
{
    x++;
}
x += 4;
~~~`, { code: true, options: [o('    cmpl $2, -4(%rbp)\n    je .L2\n    addl $1, -4(%rbp)\n.L2\n    addl $4, -4(%rbp)', 1), o('    cmpl $2, -4(%rbp)\n    jne .L2\n    addl $1, -4(%rbp)\n.L2\n    addl $4, -4(%rbp)', 0, 'The jump must test the OPPOSITE condition to skip the body.', 'jump-same'), o('.L2\n    cmpl $2, -4(%rbp)\n    je .L2\n    addl $1, -4(%rbp)\n    addl $0, 4(%rbp)', 0, 'Jumping back makes a loop, and $0 / 4(%rbp) are wrong.', 'jump-same'), o('    cmpl $2, -4(%rbp)\n    jne .L2\n    addl $1, -4(%rbp)\n.L2\n    addl $0, 4(%rbp)', 0, 'Wrong jump and the wrong add.', 'jump-same')], explain: 'Skip x++ when x == 2 (je, the opposite of !=), then always add 4.', strategy: 'opposite' });

  q(4, 'a3', 'a3.deref', 'mcq', R`Given this assembly code, what is the C code that produced it?
~~~asm
movl $11,(%rax)
~~~`, { options: [o('x = 11', 0, 'The parentheses mean "the memory at the address in %rax".', 'lea-deref'), o('x = 0xB', 0, 'Same value, but still missing the dereference.', 'lea-deref'), o('*x = y', 0, 'The source is the constant $11.', 'lea-deref'), o('*x = 11', 1)], explain: '«(%rax)» is a dereference: store 11 at the address held in %rax.', strategy: 'asmtrace' });

  q('20', 'a6', 'a6.fill', 'fill', R`This code checks if 3 lengths can be turned into a triangle. Three lengths make a valid triangle if «(a + b > c) && (a + c > b) && (b + c > a)». If a triangle is valid, this code returns a 1; otherwise, it returns 0.
~~~asm
can_make_triangle:
    pushq %rbp
    movq %rsp, %rbp
    subq $16, %rsp
    movl %edi, -4(%rbp)
    movl %esi, -8(%rbp)
    movl %edx, -12(%rbp)
    movq -4(%rbp), %edx
    movl -8(%rbp), %eax
    addl %edx, %eax
    cmpl %eax, -12(%rbp)
    jl .L2
    movl $0, %eax
    < A > .L3
.L2:
    movl -8(%rbp), %edx
    movl -12(%rbp), %eax
    addl %edx, %eax
    cmpl %eax, < B >
    jl .L4
    movl $0, %eax
    jmp .L3
.L4:
    movl -4(%rbp), %edx
    movl < C >, %eax
    addl %edx, %eax
    cmpl %eax, -8(%rbp)
    jl .L5
    movl $0, %eax
    jmp .L3
.L5:
    movl < D >, %eax
.L3:
    leave
    ret
~~~
20a. Fill in the blanks A, B, C, and D above.`, { blanks: [{ label: 'A', accept: ['jmp'] }, { label: 'B', accept: ['-4(%rbp)'] }, { label: 'C', accept: ['-12(%rbp)'] }, { label: 'D', accept: ['$1'] }], answerText: 'A: jmp   B: -4(%rbp)   C: -12(%rbp)   D: $1', steps: ['After a failed test the function returns 0 and must skip to the end: A is jmp.', 'Second test is b + c > a, so compare with a at -4(%rbp): B.', 'Third test is a + c > b: load c from -12(%rbp): C.', 'All tests passed: return 1, D is $1.'], explain: 'a is at -4(%rbp), b at -8(%rbp), c at -12(%rbp).', strategy: 'opposite' });

  q('20b', 'a6', 'a6.read', 'explain', R`20b. (Same triangle code as above.) Why is the line «movl $0, %eax» repeated several times? What is it doing?`, { keywords: [{ label: 'puts the return value 0 in %eax', any: ['return 0', 'returns 0', 'return value', 'returning 0', '%eax'] }, { label: 'once for each condition that can fail', any: ['fail', 'each condition', 'each test', 'invalid', 'not a triangle', 'false'] }], model: 'Each of the three tests can fail. When one fails the function must return 0, so it puts 0 in %eax (the return register) and jumps to the end. That happens once per test.', explain: '%eax holds the return value.', strategy: 'convention' });

  q('20c', 'a5', 'a5.frame', 'text', R`20c. Imagine you modified this assembly. What is the minimum possible size for the stack frame (without the base pointer)? Don't forget your units!`, { acceptRe: ['^12\\s*(bytes?|b)$'], answerText: '12 bytes', explain: 'Three ints: 3 × 4 = 12 bytes.', strategy: 'framesum' });

  q('20d', 'a2', 'a2.mov', 'explain', R`20d. One of the lines above has a syntax error. Which one is it and how would you fix it? (It will not be one of the ones with a blank in it, nor should it impact your ability to understand the function.)`, { keywords: [{ label: 'the line movq -4(%rbp), %edx', any: ['movq -4(%rbp)', 'movq -4(%rbp), %edx', 'movq'] }, { label: 'q (8 bytes) does not match the 4-byte register %edx', any: ['8 byte', '8-byte', '32-bit', '32 bit', '4 byte', '4-byte', 'size', 'suffix', 'mismatch'] }, { label: 'fix: movl -4(%rbp), %edx', any: ['movl -4(%rbp), %edx', 'movl -4(%rbp),%edx', 'movl'] }], model: '«movq -4(%rbp), %edx»: the q suffix means 8 bytes but %edx is a 4-byte register (and a is a 4-byte int). Fix: «movl -4(%rbp), %edx».', explain: 'Suffix and register size must agree: b 1, w 2, l 4, q 8.', strategy: 'asmtrace' });

  q('SD', 'a5', 'a5.call', 'fill', R`Examine the stack diagram below.
- Assume that the base pointer of «main()» starts with a value of 940 (in decimal).
- «main()»'s stack frame has 40 bytes (not including the base pointer).
- «func()»'s stack frame has 16 bytes (not including the base pointer).
- The address of the next instruction is 114.

Write the missing values that are used to add a stack frame for «func()» onto the stack in the blanks below. All answers should be numerical values, written in decimal.

:::tip
The drawing is not reproduced here. SPA is main's stack pointer, SPB the stack pointer after «call» pushes the return address, SPC (= BPB) after «pushq %rbp», and SPD after func reserves its frame. Stack items A and B are the two values pushed.
:::`, { blanks: [{ label: 'SPA', num: 900, base: 10 }, { label: 'SPB', num: 892, base: 10 }, { label: 'SPC / BPB', num: 884, base: 10 }, { label: 'SPD', num: 868, base: 10 }, { label: 'stack item A', num: 114, base: 10 }, { label: 'stack item B', num: 940, base: 10 }], answerText: 'SPA 900, SPB 892, SPC/BPB 884, SPD 868, item A 114, item B 940', steps: ['main: 940 − 40 = 900 (SPA)', 'call pushes the return address 114: 900 − 8 = 892 (SPB, item A = 114)', 'pushq %rbp saves main\'s base pointer 940: 892 − 8 = 884 (SPC, item B = 940); movq %rsp, %rbp makes BPB = 884', 'subq $16: 884 − 16 = 868 (SPD)'], explain: 'Every push or call subtracts 8; the frame is reserved with subq.', strategy: 'stackdraw' });

  // =====================================================================================
  // Classwork and advanced organizers: summaries of what each one asked (not transcriptions).
  CS.CLASSWORK = [
    { id: 'CW1', title: 'Classwork 1', topics: ['b1'], about: 'Reading man pages: the synopsis and options of ls, rm, cp and other common commands.' },
    { id: 'CW2', title: 'Classwork 2', topics: ['b1', 'b2'], about: 'mkdir -p, ls -X, and chmod with letters (ug+x) and numbers (770).' },
    { id: 'CW3', title: 'Classwork 3', topics: ['b3'], about: 'Creating and extracting tar and zip archives.' },
    { id: 'P1', title: 'Project 1: Bash Scripting', topics: ['b4', 'b5'], about: 'A Bash scripting project: archive files and handle arguments.' },
    { id: 'AO-IO', title: 'Advanced organizer: C I/O', topics: ['c3'], about: 'Twelve questions on printf, scanf, format specifiers and streams.' },
    { id: 'CW4', title: 'Classwork 4', topics: ['c3'], about: 'printf format specifiers and reading input with scanf.' },
    { id: 'CW5', title: 'Classwork 5', topics: ['c3'], about: 'fopen, fclose, fgetc, fgets, the FILE type and a code analysis question.' },
    { id: 'CW6', title: 'Classwork 6', topics: ['c5', 'c8'], about: 'Array notation versus pointer notation, and pointers to structs.' },
    { id: 'AO-NB', title: 'Advanced organizer: Numeric bases', topics: ['c10', 'c11'], about: 'Positional numbering and converting between binary, decimal and hexadecimal.' },
    { id: 'STRCAT', title: 'Classwork: my_strcat', topics: ['c6'], about: 'Writing your own strcat.' },
    { id: 'CW9', title: 'Classwork 9', topics: ['c6', 'c7'], about: 'string_duplicate: copying a string into newly allocated memory.' },
    { id: 'CW11', title: 'Classwork 11', topics: ['a1'], about: 'The flavor of assembly (AT&T) and size suffixes (b 1, w 2, l 4, q 8 bytes).' },
    { id: 'CW12', title: 'Classwork 12', topics: ['a4'], about: 'if and while in assembly: which way each jump goes.' },
    { id: 'CW13', title: 'Classwork 13', topics: ['a5', 'a6'], about: 'Counting parameters and naming the control structures in assembly.' },
    { id: 'CW14', title: 'Classwork 14', topics: ['a5'], about: 'pushq, popq, call, leave and ret.' },
    { id: 'CW15', title: 'Classwork 15', topics: ['a2', 'a3'], about: 'mov versus lea, pointer arithmetic, double dereference, and a memory chain 0x1000 → 0x2000 → 0x3000 → 17.' }
  ];

  CS.FINAL = { when: '2026-12-14T19:00:00', label: 'Monday, December 14, 7:00–9:00pm', minutes: 120 };

  CS.ORIGINALS = EX;
  CS.ORIGINAL_ITEMS = EX.flatMap((e) => e.sections.flatMap((s) => s.items));
})(window.CS = window.CS || {});
