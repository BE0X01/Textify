!include nsDialogs.nsh
!include FileFunc.nsh

!ifndef BUILD_UNINSTALLER
Var TextifyFolderInput
Var TextifyFolderError

LangString TEXTIFY_DIR_TITLE 1042 "설치 위치 선택"
LangString TEXTIFY_DIR_TITLE 1033 "Choose installation location"
LangString TEXTIFY_DIR_SUBTITLE 1042 "Textify를 설치할 위치를 선택하세요."
LangString TEXTIFY_DIR_SUBTITLE 1033 "Choose where to install Textify."
LangString TEXTIFY_DIR_BROWSE 1042 "찾아보기…"
LangString TEXTIFY_DIR_BROWSE 1033 "Browse…"
LangString TEXTIFY_DIR_INVALID 1042 "드라이브 문자 또는 네트워크 경로로 시작하는 폴더를 입력하세요."
LangString TEXTIFY_DIR_INVALID 1033 "Enter a folder starting with a drive letter or a network path."

Function textifyNormalizeDirectory
  Exch $0
  Push $1
  StrCpy $1 $0 2
  StrCmp $1 "\\" textifyAbsolute
  StrCpy $1 $0 2 1
  StrCmp $1 ":\" textifyAbsolute
  StrCmp $1 ":/" textifyAbsolute textifyInvalidDirectory
  textifyAbsolute:
    System::Call 'kernel32::GetFullPathNameW(w r0,i ${NSIS_MAX_STRLEN},w .r0,p 0)i.r1'
    IntCmp $1 0 textifyInvalidDirectory textifyInvalidDirectory 0
    IntCmp $1 ${NSIS_MAX_STRLEN} textifyInvalidDirectory 0 textifyInvalidDirectory
  textifyTrimSlash:
    StrCpy $1 $0 1 -1
    StrCmp $1 "\" 0 textifyCheckLeaf
    StrCpy $0 $0 -1
    Goto textifyTrimSlash
  textifyCheckLeaf:
    ${GetFileName} "$0" $1
    StrCmp $1 "Textify" textifyNormalized
    StrCpy $0 "$0\Textify"
    Goto textifyNormalized
  textifyInvalidDirectory:
    StrCpy $0 ""
  textifyNormalized:
    Pop $1
    Exch $0
FunctionEnd

!macro customWelcomePage
  Page custom textifyDirectoryPage textifyDirectoryLeave

  Function textifyDirectoryPage
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "$(TEXTIFY_DIR_TITLE)" "$(TEXTIFY_DIR_SUBTITLE)"
    nsDialogs::Create 1018
    Pop $0
    StrCmp $0 error 0 +2
    Abort

    ${NSD_CreateLabel} 0 5u 100% 18u "$(TEXTIFY_DIR_SUBTITLE)"
    Pop $0
    ${NSD_CreateDirRequest} 0 30u 75% 14u "$INSTDIR"
    Pop $TextifyFolderInput
    ${NSD_OnChange} $TextifyFolderInput textifyDirectoryEdited
    ${NSD_CreateBrowseButton} 77% 29u 23% 16u "$(TEXTIFY_DIR_BROWSE)"
    Pop $0
    ${NSD_OnClick} $0 textifyBrowseFolder
    ${NSD_CreateLabel} 0 57u 100% 25u ""
    Pop $TextifyFolderError
    Call textifyValidateDirectory
    nsDialogs::Show
  FunctionEnd

  Function textifyDirectoryEdited
    Pop $0
    Call textifyValidateDirectory
  FunctionEnd

  Function textifyValidateDirectory
    ${NSD_GetText} $TextifyFolderInput $0
    Push $0
    Call textifyNormalizeDirectory
    Pop $0
    GetDlgItem $1 $HWNDPARENT 1
    ${If} $0 == ""
      ${NSD_SetText} $TextifyFolderError "$(TEXTIFY_DIR_INVALID)"
      EnableWindow $1 0
    ${Else}
      ${NSD_SetText} $TextifyFolderError ""
      EnableWindow $1 1
    ${EndIf}
  FunctionEnd

  Function textifyBrowseFolder
    Pop $0
    ${NSD_GetText} $TextifyFolderInput $0
    nsDialogs::SelectFolderDialog "$(TEXTIFY_DIR_TITLE)" "$0"
    Pop $0
    ${If} $0 != error
      Push $0
      Call textifyNormalizeDirectory
      Pop $0
      ${If} $0 != ""
        ${NSD_SetText} $TextifyFolderInput "$0"
        Call textifyValidateDirectory
      ${EndIf}
    ${EndIf}
  FunctionEnd

  Function textifyDirectoryLeave
    ${NSD_GetText} $TextifyFolderInput $0
    Push $0
    Call textifyNormalizeDirectory
    Pop $0
    ${If} $0 == ""
      Abort
    ${EndIf}
    StrCpy $INSTDIR "$0"
  FunctionEnd
!macroend
!endif

!ifndef BUILD_UNINSTALLER
Var TextifyPreviousMachineDir

!macro customInit
  ReadRegStr $TextifyPreviousMachineDir HKLM "${INSTALL_REGISTRY_KEY}" "InstallLocation"
!macroend

!macro textifyRefreshUserAssociation CLASS
  ReadRegStr $0 HKCU "Software\Classes\${CLASS}\shell\open\command" ""
  StrCpy $1 0
  ${If} $0 == '$\"$INSTDIR\Textify.exe$\" $\"%1$\"'
    StrCpy $1 1
  ${ElseIf} $TextifyPreviousMachineDir != ""
  ${AndIf} $0 == '$\"$TextifyPreviousMachineDir\Textify.exe$\" $\"%1$\"'
    StrCpy $1 1
  ${ElseIf} $0 == '$\"$LOCALAPPDATA\Programs\Textify\Textify.exe$\" $\"%1$\"'
  ${AndIfNot} ${FileExists} "$LOCALAPPDATA\Programs\Textify\Textify.exe"
    StrCpy $1 1
  ${EndIf}
  ${If} $1 == 1
    WriteRegStr HKCU "Software\Classes\${CLASS}\shell\open\command" "" '$\"$INSTDIR\Textify.exe$\" $\"%1$\"'
    WriteRegExpandStr HKCU "Software\Classes\${CLASS}\DefaultIcon" "" "$INSTDIR\resources\textify.ico,0"
  ${EndIf}
!macroend
!endif

!macro textifyRemoveUserAssociation CLASS
  ReadRegStr $0 HKCU "Software\Classes\${CLASS}\shell\open\command" ""
  ReadRegStr $1 HKCU "Software\Classes\${CLASS}\DefaultIcon" ""
  ${If} $0 == '$\"$INSTDIR\Textify.exe$\" $\"%1$\"'
  ${AndIf} $1 == "$INSTDIR\resources\textify.ico,0"
    DeleteRegValue HKCU "Software\Classes\${CLASS}\DefaultIcon" ""
    DeleteRegValue HKCU "Software\Classes\${CLASS}\shell\open\command" ""
  ${EndIf}
!macroend

!macro customInstall
  WriteRegStr SHCTX "${UNINSTALL_REGISTRY_KEY}" "DisplayIcon" '$\"$INSTDIR\Textify.exe$\",0'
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
  !insertmacro textifyRefreshUserAssociation "Applications\Textify.exe"
  !insertmacro textifyRefreshUserAssociation "Textify.txt"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    !insertmacro textifyRemoveUserAssociation "Applications\Textify.exe"
    !insertmacro textifyRemoveUserAssociation "Textify.txt"
  ${EndIf}
  DeleteRegKey SHCTX "Software\Classes\Applications\Textify.exe"
  DeleteRegValue SHCTX "Software\Classes\.txt\OpenWithProgids" "Textify.txt"
  DeleteRegKey SHCTX "Software\Classes\Textify.txt"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "Textify"
  DeleteRegKey SHCTX "Software\Textify\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

