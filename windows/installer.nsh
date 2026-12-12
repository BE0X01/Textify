!macro customPageAfterChangeDir
  Page custom textifyEnsureInstallSubfolder
  Function textifyEnsureInstallSubfolder
    textifyTrimTrailingSlash:
      StrCpy $0 $INSTDIR 1 -1
      StrCmp $0 "\" 0 textifyCheckInstallLeaf
      StrCpy $INSTDIR $INSTDIR -1
      Goto textifyTrimTrailingSlash
    textifyCheckInstallLeaf:
      ${GetFileName} "$INSTDIR" $0
      StrCmp $0 "Textify" textifyFolderReady
      StrCpy $INSTDIR "$INSTDIR\Textify"
    textifyFolderReady:
      Abort
  FunctionEnd
!macroend

!macro customInstall
  WriteRegStr SHCTX "Software\Classes\Applications\Textify.exe" "FriendlyAppName" "Textify"
  WriteRegExpandStr SHCTX "Software\Classes\Applications\Textify.exe\DefaultIcon" "" "$INSTDIR\resources\textify.ico,0"
  WriteRegStr SHCTX "Software\Classes\Applications\Textify.exe\SupportedTypes" ".txt" ""
  WriteRegStr SHCTX "Software\Classes\Applications\Textify.exe\shell\open\command" "" '$\"$INSTDIR\Textify.exe$\" $\"%1$\"'
  WriteRegStr SHCTX "Software\Classes\.txt\OpenWithProgids" "Textify.txt" ""
  WriteRegStr SHCTX "Software\Classes\Textify.txt" "" "Textify 텍스트 문서"
  WriteRegExpandStr SHCTX "Software\Classes\Textify.txt\DefaultIcon" "" "$INSTDIR\resources\textify.ico,0"
  WriteRegStr SHCTX "Software\Classes\Textify.txt\shell\open\command" "" '$\"$INSTDIR\Textify.exe$\" $\"%1$\"'
  WriteRegStr SHCTX "Software\Textify\Capabilities" "ApplicationName" "Textify"
  WriteRegStr SHCTX "Software\Textify\Capabilities" "ApplicationDescription" "마크다운 텍스트 편집기"
  WriteRegStr SHCTX "Software\Textify\Capabilities" "ApplicationIcon" "$INSTDIR\resources\textify.ico,0"
  WriteRegStr SHCTX "Software\Textify\Capabilities\FileAssociations" ".txt" "Textify.txt"
  WriteRegStr SHCTX "Software\RegisteredApplications" "Textify" "Software\Textify\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\Applications\Textify.exe"
  DeleteRegValue SHCTX "Software\Classes\.txt\OpenWithProgids" "Textify.txt"
  DeleteRegKey SHCTX "Software\Classes\Textify.txt"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "Textify"
  DeleteRegKey SHCTX "Software\Textify\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

