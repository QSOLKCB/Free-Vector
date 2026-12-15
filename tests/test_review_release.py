# SPDX-License-Identifier: Apache-2.0
"""Synthetic records exercise the detached dossier boundary only."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from review_release import HOSTED, encode, local_results, owner_instructions, verify


class ReviewRelease(unittest.TestCase):
    def setUp(self):
        self.identity = dict(commit='a'*40,tree='b'*40,zipSha256='c'*64,evidenceSha256='d'*64)
        self.records = {
            HOSTED:encode(dict(jobs=[dict(name='flight',observations=['707 pass','Ran 100 tests in 2s'])]))}
        sample = {'bun':'707 pass\n 0 fail\nRan 707 tests across 117 files.',
                  'python':'Ran 100 tests in 2s\n\nOK',
                  'versions':'1.4.5\nuv 1\nPython 3.12\ngit version 2',
                  'rebuild':'PASS  Git history, audit and clean archive '+'c'*64,
                  'reference':'PASS  Original replay matched\nPASS  Independent career reports matched',
                  'extended':'PASS  evidence, replay and rebuild match '+'c'*64}
        for key, text in sample.items():
            line = 'FV-010 {commit} {tree} {zipSha256} '.format(**self.identity) + key
            self.records['logs/'+key+'.log'] = (line+'\n'+text+'\n').encode()

    def test_reject_stale_headers_and_partial_suites(self):
        result = local_results(self.records,self.identity)
        self.assertEqual((result['bun'],result['python']),(707,100))
        for section, old, new in [('reference',b'a'*40,b'f'*40), ('versions',b'b'*40,b'e'*40),
                                  ('bun',b'707',b'1'),('python',b'100',b'1'),
                                  ('python',b'100',b'99'), ('extended',b'PASS',b'FAIL'),
                                  ('reference',b'Original replay matched',b'partial'),
                                  ('rebuild',b'archive',b'wrong')]:
            path = 'logs/'+section+'.log'
            altered = {**self.records,path:self.records[path].replace(old,new)}
            with self.subTest(section=section, new=new), self.assertRaises(ValueError):
                local_results(altered,self.identity)

    def test_no_approval_or_guessed_candidate_in_owner_run(self):
        text = owner_instructions(self.identity).decode()
        for item in self.identity.values():
            self.assertIn(item,text)
        self.assertIn("HEAD^{tree}",text)
        self.assertIn('three separate decisions',text)

    def test_reject_wrong_external_seal_before_opening(self):
        with TemporaryDirectory() as tmp:
            target = Path(tmp)/'review.zip'
            target.write_bytes(b'not the review')
            with self.assertRaisesRegex(ValueError,'supplied digest'):
                verify(target,'0'*64)
