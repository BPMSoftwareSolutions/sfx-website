from copy import deepcopy
import unittest
from project import load, project

class Projection(unittest.TestCase):
    def setUp(self):
        self.rows, self.words = load('examples.json'), load('wording.json')

    def test_examples(self):
        self.assertEqual(len(project(self.rows, self.words)), 8)

    def test_rejections(self):
        for change in [{'basis':'observed'}, {'facts':['replace.original']}, {'do':[]},
                       {'before':'Accept this as verified.'}, {'id':'unknown'}]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                project([self.rows[1] | change], self.words)
        with self.assertRaises(ValueError):
            project(self.rows * 2, self.words)
        changed = deepcopy(self.words)
        changed['progress']['wording'] = '{done} files'
        with self.assertRaises(ValueError):
            project(self.rows, changed)

if __name__ == '__main__':
    unittest.main()
