const { LanguageClient, TransportKind } = require('vscode-languageclient/node');
const path = require('path');
const fs = require('fs');
const { workspace, ExtensionContext } = require('vscode');

const LSP_BINARY_NAME = 'hts-lsp';
const HTS_PRESS_MAIN_JS = 'hts-press.js';
const HTS_PRESS_CONFIG_FILE = 'hts.toml';
const HTS_PRESS_CONFIG_JSON = 'config.json';
const HTS_PRESS_DATA_JSON = 'db.json';
const HTS_PRESS_CONSTANTS_JS = 'constants.js';
const HTS_PRESS_DIR = 'hts-press';
const TARGET_DIR = 'target';
const HTS_RUNNER_DIR = 'hts-runner';
const DEBUG_DIR = 'debug';
const RELEASE_DIR = 'release';
const NODE_MODULES_DIR = 'node_modules';
const BIN_DIR = '.bin';
const CARGO_DIR = '.cargo';
const LOCAL_DIR = '.local';
const USR_LOCAL_BIN_LSP = '/usr/local/bin/hts-lsp';
const CONFIG_SECTION = 'hts';
const CONFIG_KEY_LSP_ENABLED = 'lsp.enabled';
const CONFIG_KEY_LSP_JS_SUPPORT = 'lsp.enabledJsSupport';
const CONFIG_KEY_LSP_PATH = 'lsp.path';
const LANGUAGE_ID_HTS = 'hts';
const LANGUAGE_ID_JAVASCRIPT = 'javascript';
const LANGUAGE_ID_JAVASCRIPT_REACT = 'javascriptreact';
const LANGUAGE_ID_TYPESCRIPT = 'typescript';
const LANGUAGE_ID_TYPESCRIPT_REACT = 'typescriptreact';
const SCHEME_FILE = 'file';
const CLIENT_ID = 'hts-lsp';
const CLIENT_NAME = 'HTS Language Server';

let client;

function findLspBinary() {
    const config = workspace.getConfiguration(CONFIG_SECTION);
    const configPath = config.get(CONFIG_KEY_LSP_PATH);
    if (configPath && fs.existsSync(configPath)) {
        return configPath;
    }

    const workspaceRoot = workspace.workspaceFolders && workspace.workspaceFolders[0];
    if (workspaceRoot) {
        const localPaths = [
            path.join(workspaceRoot.uri.fsPath, NODE_MODULES_DIR, BIN_DIR, LSP_BINARY_NAME),
            path.join(workspaceRoot.uri.fsPath, HTS_RUNNER_DIR, TARGET_DIR, DEBUG_DIR, LSP_BINARY_NAME),
            path.join(workspaceRoot.uri.fsPath, HTS_RUNNER_DIR, TARGET_DIR, RELEASE_DIR, LSP_BINARY_NAME),
            path.join(workspaceRoot.uri.fsPath, TARGET_DIR, DEBUG_DIR, LSP_BINARY_NAME),
            path.join(workspaceRoot.uri.fsPath, TARGET_DIR, RELEASE_DIR, LSP_BINARY_NAME),
        ];
        for (const p of localPaths) {
            if (fs.existsSync(p)) {
                return p;
            }
        }
    }

    const homeDir = process.env.HOME || process.env.USERPROFILE;
    if (homeDir) {
        const globalPaths = [
            path.join(homeDir, CARGO_DIR, 'bin', LSP_BINARY_NAME),
            path.join(homeDir, LOCAL_DIR, 'bin', LSP_BINARY_NAME),
            USR_LOCAL_BIN_LSP,
        ];
        for (const p of globalPaths) {
            if (fs.existsSync(p)) {
                return p;
            }
        }
    }

    return LSP_BINARY_NAME;
}

function isHtsPressProject() {
    const workspaceRoot = workspace.workspaceFolders && workspace.workspaceFolders[0];
    if (!workspaceRoot) return false;
    const rootPath = workspaceRoot.uri.fsPath;
    return fs.existsSync(path.join(rootPath, HTS_PRESS_MAIN_JS))
        || fs.existsSync(path.join(rootPath, HTS_PRESS_DIR, HTS_PRESS_MAIN_JS))
        || fs.existsSync(path.join(rootPath, HTS_PRESS_CONFIG_FILE));
}

function activate(context) {
    const config = workspace.getConfiguration(CONFIG_SECTION);
    const lspEnabled = config.get(CONFIG_KEY_LSP_ENABLED, true);
    const jsSupportEnabled = config.get(CONFIG_KEY_LSP_JS_SUPPORT, true);
    const isHtsPress = isHtsPressProject();

    if (!lspEnabled) {
        return;
    }

    const lspBinary = findLspBinary();

    const serverOptions = {
        run: {
            command: lspBinary,
            transport: TransportKind.stdio,
        },
        debug: {
            command: lspBinary,
            transport: TransportKind.stdio,
        },
    };

    const documentSelector = [
        { scheme: SCHEME_FILE, language: LANGUAGE_ID_HTS },
    ];

    if (jsSupportEnabled && isHtsPress) {
        documentSelector.push(
            { scheme: SCHEME_FILE, language: LANGUAGE_ID_JAVASCRIPT },
            { scheme: SCHEME_FILE, language: LANGUAGE_ID_JAVASCRIPT_REACT },
            { scheme: SCHEME_FILE, language: LANGUAGE_ID_TYPESCRIPT },
            { scheme: SCHEME_FILE, language: LANGUAGE_ID_TYPESCRIPT_REACT },
        );
    }

    const clientOptions = {
        documentSelector,
        synchronize: {
            fileEvents: [
                workspace.createFileSystemWatcher('**/' + HTS_PRESS_CONFIG_FILE),
                workspace.createFileSystemWatcher('**/' + HTS_PRESS_MAIN_JS),
                workspace.createFileSystemWatcher('**/' + HTS_PRESS_CONFIG_JSON),
                workspace.createFileSystemWatcher('**/' + HTS_PRESS_DATA_JSON),
                workspace.createFileSystemWatcher('**/' + HTS_PRESS_CONSTANTS_JS),
            ],
        },
    };

    client = new LanguageClient(
        CLIENT_ID,
        CLIENT_NAME,
        serverOptions,
        clientOptions
    );

    client.start();
}

function deactivate() {
    if (!client) {
        return undefined;
    }
    return client.stop();
}

module.exports = { activate, deactivate };
