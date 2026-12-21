@echo off
@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    http://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper (only-script) startup script for Windows
@REM ----------------------------------------------------------------------------

setlocal EnableExtensions

set "SCRIPT_DIR=%~dp0"
set "PROPS_FILE=%SCRIPT_DIR%.mvn\wrapper\maven-wrapper.properties"

if not exist "%PROPS_FILE%" (
  echo ERROR: Missing "%PROPS_FILE%" 1>&2
  exit /b 1
)

set "DIST_URL="
set "DIST_SHA256="
for /f "usebackq tokens=1,* delims==" %%A in ("%PROPS_FILE%") do (
  if /i "%%A"=="distributionUrl" set "DIST_URL=%%B"
  if /i "%%A"=="distributionSha256Sum" set "DIST_SHA256=%%B"
)

if "%DIST_URL%"=="" (
  echo ERROR: distributionUrl is not configured in "%PROPS_FILE%" 1>&2
  exit /b 1
)

for %%F in ("%DIST_URL%") do set "ARCHIVE_NAME=%%~nxF"
set "DIST_NAME=%ARCHIVE_NAME:-bin.zip=%"
set "DIST_NAME=%DIST_NAME:.zip=%"

if "%MAVEN_USER_HOME%"=="" (
  set "MAVEN_USER_HOME=%USERPROFILE%\.m2"
)
set "INSTALL_BASE=%MAVEN_USER_HOME%\wrapper\dists\%DIST_NAME%"
set "MAVEN_HOME_DIR=%INSTALL_BASE%\%DIST_NAME%"
set "MAVEN_CMD=%MAVEN_HOME_DIR%\bin\mvn.cmd"

if not exist "%MAVEN_CMD%" (
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ErrorActionPreference = 'Stop'; " ^
    "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; " ^
    "$installBase = '%INSTALL_BASE%'; " ^
    "$archive = Join-Path $installBase '%ARCHIVE_NAME%.tmp'; " ^
    "New-Item -ItemType Directory -Force -Path $installBase | Out-Null; " ^
    "Write-Host 'Downloading Apache Maven from %DIST_URL% ...'; " ^
    "Invoke-WebRequest -Uri '%DIST_URL%' -OutFile $archive -UseBasicParsing; " ^
    "$expected = '%DIST_SHA256%'; " ^
    "if ($expected) { " ^
    "  $actual = (Get-FileHash -Path $archive -Algorithm SHA256).Hash.ToLower(); " ^
    "  if ($actual -ne $expected.ToLower()) { " ^
    "    Remove-Item -Force $archive -ErrorAction SilentlyContinue; " ^
    "    throw ('SHA-256 mismatch! Expected ' + $expected + ' but got ' + $actual); " ^
    "  } " ^
    "} " ^
    "Expand-Archive -Path $archive -DestinationPath $installBase -Force; " ^
    "Remove-Item -Force $archive -ErrorAction SilentlyContinue;"
  if errorlevel 1 (
    echo ERROR: Failed to download or verify Apache Maven. 1>&2
    exit /b 1
  )
)

call "%MAVEN_CMD%" %*
exit /b %ERRORLEVEL%
