# SPDX-License-Identifier: Apache-2.0
"""Qualification receipts preserve the full ordered Git parent field."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_frontier import commit_identity


class FrontierQualification(unittest.TestCase):
    def test_single_parent(self):
        head, tree, parent = 'a' * 40, 'b' * 40, 'c' * 40
        with patch('qualify_frontier.git', return_value=f'{head} {tree} {parent}') as git:
            self.assertEqual(commit_identity(), (head, tree, parent))
            git.assert_called_once_with('log', '-1', '--format=%H %T %P')

    def test_merged_parent_field(self):
        # Actual FV-012 merge, in the order emitted by Git.
        head = '93c2b8939e3be42958e03889e1b2180c3753c623'
        tree = '5cbbfbb79f91dfafbe886841883fe7b3f90bd965'
        parents = '189d292dbcdfa6ad4ada344ce2bdf38f63e74d97 fd66b122368e7e05432f7617f91955777d935167'
        with patch('qualify_frontier.git', return_value=f'{head} {tree} {parents}'):
            self.assertEqual(commit_identity(), (head, tree, parents))

    def test_root_parent_field(self):
        head, tree = 'a' * 40, 'b' * 40
        with patch('qualify_frontier.git', return_value=f'{head} {tree}'):
            self.assertEqual(commit_identity(), (head, tree, ''))


if __name__ == '__main__':
    unittest.main()
