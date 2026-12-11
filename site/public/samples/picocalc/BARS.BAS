' Four readings, one bar per reading.
PRINT "POCKET BAR CHART"
FOR N = 1 TO 4
  READ V
  PRINT CHR$(64 + N); " "; STRING$(V, "#")
NEXT N
DATA 3, 7, 5, 9
END
