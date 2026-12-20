# Second worker: runs Murtada's weather_fetch logic over the airport list in reverse order (skips files already there).
import importlib.util, sys
spec = importlib.util.spec_from_file_location("wf", sys.argv[1]); wf = importlib.util.module_from_spec(spec); spec.loader.exec_module(wf)
_air = wf.airports
wf.airports = lambda d: list(reversed(_air(d)))
sys.argv = [sys.argv[1]] + sys.argv[2:]
wf.main()
