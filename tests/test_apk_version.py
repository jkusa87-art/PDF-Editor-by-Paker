import importlib.util
import pathlib
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location("apk_version", pathlib.Path(__file__).parents[1] / "scripts" / "check-apk-version.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def apk(version, code, package=m.PACKAGE):
    return f"package: name='{package}' versionCode='{code}' versionName='{version}'"


class ApkVersionTest(unittest.TestCase):
    def test_strictly_increasing_version(self):
        self.assertEqual(m.compare("0.20.11", apk("0.20.10", 2010), apk("0.20.11", 2011)),
                         ("0.20.10", 2010, "0.20.11", 2011))

    def test_equal_or_lower_code_is_rejected(self):
        for candidate in (apk("0.20.11", 2010), apk("0.20.11", 2009)):
            with self.subTest(candidate=candidate), self.assertRaises(ValueError):
                m.compare("0.20.11", apk("0.20.10", 2010), candidate)

    def test_wrong_version_name_or_package_is_rejected(self):
        for candidate in (apk("0.20.10", 2011), apk("0.20.11", 2011, "invalid.package")):
            with self.subTest(candidate=candidate), self.assertRaises(ValueError):
                m.compare("0.20.11", apk("0.20.10", 2010), candidate)

    def test_newer_previous_release_is_rejected(self):
        with self.assertRaises(ValueError):
            m.compare("0.20.11", apk("0.20.12", 2012), apk("0.20.11", 2011))

    def test_version_code_mapping_and_limits(self):
        self.assertEqual(m.version_code("1.2.3"), 10203)
        for version in ("v0.20.11", "0.020.11", "0.20.100", "0.0.0"):
            with self.subTest(version=version), self.assertRaises(ValueError):
                m.version_code(version)

    def test_project_versions_must_match(self):
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            (root / "PakerEditor").mkdir()
            (root / "PakerEditorAndroid").mkdir()
            (root / "PakerEditor/PakerEditor.csproj").write_text("<Project><Version>0.20.11</Version></Project>")
            (root / "PakerEditorAndroid/PakerEditorAndroid.csproj").write_text(
                "<Project><ApplicationId>io.github.jkusa87art.pakereditor</ApplicationId>"
                "<ApplicationDisplayVersion>0.20.11</ApplicationDisplayVersion>"
                "<ApplicationVersion>2011</ApplicationVersion></Project>")
            self.assertEqual(m.project_version(root), "0.20.11")

    def test_cli_accepts_documented_apk_arguments(self):
        with mock.patch.object(m.subprocess, "check_output",
                               side_effect=[apk("0.20.10", 2010), apk("0.20.11", 2011)]) as check:
            m.main(["check-apk-version.py", "apk", "0.20.11", "aapt", "old.apk", "new.apk"])
        self.assertEqual(check.call_count, 2)

    def test_cli_rejects_missing_apk_argument(self):
        with self.assertRaises(SystemExit):
            m.main(["check-apk-version.py", "apk", "0.20.11", "aapt", "old.apk"])


if __name__ == "__main__":
    unittest.main()
