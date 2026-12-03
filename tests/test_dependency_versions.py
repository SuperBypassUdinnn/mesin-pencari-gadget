"""Regression tests for the startup dependency-version log.

The ML stack (torch / sentence-transformers) is tightly coupled; logging
installed versions at startup makes environment drift visible instead of
surfacing later as an S-BERT engine failure at query time.
"""

from importlib import metadata

from backend.app.main import log_dependency_versions


def test_dependency_versions_logs_the_ml_stack(capsys):
    versions = log_dependency_versions()

    assert set(versions) == {"torch", "sentence-transformers"}
    for version in versions.values():
        assert isinstance(version, str)
        assert version
    output = capsys.readouterr().out
    assert "[API Startup] dependency torch==" in output
    assert "[API Startup] dependency sentence-transformers==" in output


def test_dependency_versions_survives_missing_distributions(monkeypatch):
    def raise_package_not_found(distribution):
        raise metadata.PackageNotFoundError(distribution)

    monkeypatch.setattr(
        "backend.app.main.importlib_metadata.version",
        raise_package_not_found,
    )

    versions = log_dependency_versions()

    assert versions == {
        "torch": "not installed",
        "sentence-transformers": "not installed",
    }
