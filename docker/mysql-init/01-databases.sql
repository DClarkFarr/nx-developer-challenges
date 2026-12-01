-- One database per challenge app, plus a *_test twin used by each app's vitest specs.
CREATE DATABASE IF NOT EXISTS sqlq;     CREATE DATABASE IF NOT EXISTS sqlq_test;
CREATE DATABASE IF NOT EXISTS sqltx;    CREATE DATABASE IF NOT EXISTS sqltx_test;
CREATE DATABASE IF NOT EXISTS sqlperf;  CREATE DATABASE IF NOT EXISTS sqlperf_test;
CREATE DATABASE IF NOT EXISTS nodeb;    CREATE DATABASE IF NOT EXISTS nodeb_test;
