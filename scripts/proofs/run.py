"""Runs one of the scripts beside this one. Python's -I leaves their folder out of the path."""
import pathlib, runpy, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.argv = sys.argv[1:]
runpy.run_path(str(HERE / f'{sys.argv[0]}.py'), run_name='__main__')
